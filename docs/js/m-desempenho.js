/* SGRH-Marávia 2.2 – Perfil de desempenho (radar de competências), histórico de avaliações desde 2018,
   ficha anual do pessoal docente (Resolução n.º 19/2019) e edição do percurso. Autor: Alberto Adélia Manhice */
'use strict';

/* Pontuação média por critério de uma ficha (semestral → média dos dois semestres; anual → única) */
R.pontosCriterios = function (a) {
  const def = R.SAD[a.categoria] || R.SAD.tecnico; const p = a.pontos || {}; const out = [];
  def.grupos.forEach((g, gi) => g.c.forEach((c, ci) => {
    const k = gi + '-' + ci; const v1 = (p.s1 || {})[k], v2 = (p.s2 || {})[k];
    const vs = [v1, def.anual ? null : v2].filter(v => v !== '' && v != null).map(Number);
    out.push({ g: g.g, c, curto: R.CURTOS[c] || c, v: vs.length ? vs.reduce((x, y) => x + y, 0) / vs.length : null });
  }));
  return out;
};
R.fichasComPontos = fid => (R.dados.avaliacoes || []).filter(a => a.funcionarioId === fid && a.pontos && R.pontosCriterios(a).some(x => x.v != null)).sort((a, b) => b.ano - a.ano);

/* Cartão do perfil: radar (ficha mais recente vs anterior, mesma ficha) + tendência desde 2018 */
R.cartaoPerfilDesempenho = function (c, f, op = {}) {
  const fichas = R.fichasComPontos(f.id);
  const hist = R.dados.avaliacoes.filter(a => a.funcionarioId === f.id && a.final !== '' && a.final != null).sort((a, b) => a.ano - b.ano);
  const cat = fichas[0] ? fichas[0].categoria : R.categoriaSAD(f);
  const def = R.SAD[cat] || R.SAD.tecnico;
  if (c.querySelector('.cartao-perfil-desemp')) return; // 2.12 – nunca repetido
  const div = document.createElement('div'); div.className = 'cartao cartao-perfil-desemp';
  const media = hist.length ? hist.reduce((s, a) => s + +a.final, 0) / hist.length : null;
  const ult = hist[hist.length - 1];
  div.innerHTML = `<h3>${R.ic('radar', 'p')} Perfil de Desempenho e Competências</h3><p class="mudo" style="margin-top:0">Ficha aplicável: <b>${R.esc(def.nome)}</b>${R.emSala(f) ? '' : R.eDocente(f) ? ' (docente em funções administrativas – avaliado como técnico)' : ''}.</p>
    ${!fichas.length && !hist.length ? `<div class="vazio">Ainda sem avaliações registadas.${R.pode('editar') ? ' Use «Lançar histórico» no separador Avaliações para registar as classificações desde 2018.' : ''}</div>` : `
    <div class="grelha g2" style="gap:14px"><div>${fichas.length ? `<div class="graf" style="height:330px"><canvas class="g-radar"></canvas></div><p class="fonte">Pontuação por critério (0–20) em ${fichas[0].ano}${fichas[1] && fichas[1].categoria === fichas[0].categoria ? ' comparada com ' + fichas[1].ano : ''}.</p>` : '<div class="vazio">Sem pontuações por critério (só classificações finais).</div>'}</div>
     <div><div class="estado-sync" style="margin-top:0"><div><small>Última classificação</small><b>${ult ? R.num(+ult.final, 2) + ' · ' + ((R.classificar(+ult.final) || {}).n || '') : '–'}</b></div><div><small>Média ${hist.length ? hist[0].ano + '–' + ult.ano : ''}</small><b>${media != null ? R.num(media, 2) : '–'}</b></div><div><small>Anos avaliados</small><b>${hist.length}</b></div></div>
      ${hist.length > 1 ? '<div class="graf" style="height:220px"><canvas class="g-tend"></canvas></div>' : ''}
      ${fichas.length ? `<div style="margin-top:8px">${R.pontosFortes(fichas[0])}</div>` : ''}</div></div>`}`;
  c.appendChild(div);
  const cv = div.querySelector('.g-radar');
  if (cv) {
    const a = R.pontosCriterios(fichas[0]); const b = fichas[1] && fichas[1].categoria === fichas[0].categoria ? R.pontosCriterios(fichas[1]) : null;
    const C = R.CORES;
    R.grafico(cv, { type: 'radar', data: { labels: a.map(x => x.curto), datasets: [{ label: String(fichas[0].ano), data: a.map(x => x.v), borderColor: C[0], backgroundColor: C[0] + '40', pointRadius: 3 }].concat(b ? [{ label: String(fichas[1].ano), data: b.map(x => x.v), borderColor: C[1], backgroundColor: C[1] + '22', borderDash: [5, 4], pointRadius: 2 }] : []) },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { title: it => a[it[0].dataIndex].c } } }, scales: { r: { min: 0, max: 20, ticks: { stepSize: 5, backdropColor: 'transparent' }, pointLabels: { font: { size: 10.5 } } } } } });
  }
  const ct = div.querySelector('.g-tend');
  if (ct) R.grafico(ct, { type: 'line', data: { labels: hist.map(a => String(a.ano)), datasets: [{ label: 'Classificação final', data: hist.map(a => +a.final), borderColor: R.CORES[2], backgroundColor: R.CORES[2] + '33', fill: true }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 20 } } } });
};
R.pontosFortes = function (a) {
  const l = R.pontosCriterios(a).filter(x => x.v != null).sort((x, y) => y.v - x.v);
  if (l.length < 3) return '';
  const f = l.slice(0, 3), m = l.slice(-3).reverse().filter(x => x.v < 17);
  return `<p style="margin:4px 0"><b>Pontos fortes:</b> ${f.map(x => `${R.esc(x.curto)} (${R.num(x.v, 1)})`).join(', ')}.</p>${m.length ? `<p style="margin:4px 0"><b>A desenvolver:</b> ${m.map(x => `${R.esc(x.curto)} (${R.num(x.v, 1)})`).join(', ')}.</p>` : ''}`;
};

/* Resumo da ficha: acrescentar o perfil de desempenho */
(function () {
  const resumo = R.sepFicha.resumo;
  R.sepFicha.resumo = function (c, f) { resumo(c, f); R.cartaoPerfilDesempenho(c, f); };
  const avs = R.sepFicha.avaliacoes;
  R.sepFicha.avaliacoes = function (c, f) {
    avs(c, f);
    R.cartaoPerfilDesempenho(c, f); // 2.7 – o perfil (radar) também no separador das avaliações
    const acc = c.querySelector('.accoes');
    if (acc && R.pode('editar')) { const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = R.ic('history', 'p') + ' Lançar histórico (desde 2018)'; b.onclick = () => R.historicoAvaliacoes(f); acc.appendChild(b); }
    const scans = (R.dados.anexos || []).filter(x => x.funcionarioId === f.id && x.categoria === 'Ficha de avaliação');
    if (scans.length) { const d = document.createElement('div'); d.className = 'cartao'; d.innerHTML = `<h3>${R.ic('paperclip', 'p')} Fichas de Classificação Digitalizadas</h3><ul class="lista-simples">${R.ordenarPor(scans, x => x.ano || '').reverse().map(x => `<li><a href="/anexos/${R.esc(x.ficheiro)}" target="_blank">${R.esc(x.ano ? x.ano + ' – ' : '')}${R.esc(x.nome || x.descricao)}</a></li>`).join('')}</ul>`; c.appendChild(d); }
  };
})();

/* Lançamento rápido do histórico de classificações (2018 em diante), com digitalizações por ano */
R.historicoAvaliacoes = async function (f) {
  const anoAct = new Date().getFullYear(); const anos = []; for (let a = 2018; a < anoAct; a++) anos.push(a);
  const ex = {}; R.dados.avaliacoes.filter(a => a.funcionarioId === f.id).forEach(a => ex[a.ano] = a);
  const catPadrao = R.categoriaSAD(f);
  const r = await R.modal({
    titulo: 'Histórico de avaliações – ' + f.nome, largura: 'largo',
    corpo: `<p class="mudo" style="margin-top:0">Registe a classificação final de cada ano (0–20) a partir das fichas em papel. Pode anexar a ficha digitalizada de cada ano. Os anos com ficha completa no sistema não são alterados aqui.</p>
     <table class="tab"><thead><tr><th>Ano</th><th>Ficha</th><th class="num">Classificação (0–20)</th><th>Menção</th><th>Ficha digitalizada</th></tr></thead><tbody>${anos.map(a => { const x = ex[a]; const bloq = x && x.pontos && R.pontosCriterios(x).some(p => p.v != null); return `<tr data-ano="${a}"><td><b>${a}</b></td><td><select data-h="categoria" ${bloq ? 'disabled' : ''}>${Object.entries(R.SAD).map(([k, v]) => `<option value="${k}" ${(x ? x.categoria : (R.modeloDoAno ? R.modeloDoAno(a, f) : catPadrao)) === k ? 'selected' : ''}>${v.nome.replace(/ \(.*\)/, '')}</option>`).join('')}</select></td><td><input type="number" min="0" max="20" step="0.01" data-h="final" value="${x && x.final !== '' && x.final != null ? x.final : ''}" ${bloq ? 'disabled title="Ficha completa – edite no separador Avaliações"' : ''} style="width:100px"></td><td data-m>${x && x.final !== '' && x.final != null ? (R.classificar(+x.final) || {}).n : ''}</td><td><input type="file" data-h="scan" accept=".pdf,image/*" style="max-width:210px"></td></tr>`; }).join('')}</tbody></table>`,
    aoAbrir: m => m.querySelectorAll('[data-h="final"]').forEach(i => i.oninput = () => { const td = i.closest('tr').querySelector('[data-m]'); td.textContent = i.value === '' ? '' : (R.classificar(+i.value) || {}).n || ''; }),
    botoes: [{ l: 'Cancelar', v: null }, {
      l: 'Gravar', cls: 'prim', acc: async m => {
        const docs = []; const ups = [];
        m.querySelectorAll('tr[data-ano]').forEach(tr => {
          const ano = +tr.dataset.ano; const fin = tr.querySelector('[data-h="final"]'); const cat = tr.querySelector('[data-h="categoria"]'); const sc = tr.querySelector('[data-h="scan"]').files[0];
          if (sc) ups.push({ ano, sc });
          if (fin.disabled) return;
          const x = ex[ano]; const v = fin.value === '' ? '' : Math.max(0, Math.min(20, +fin.value));
          if (!x && v === '') return;
          if (x && String(x.final) === String(v) && x.categoria === cat.value) return;
          docs.push(Object.assign(x ? JSON.parse(JSON.stringify(x)) : R.fichaSADNova(f, ano), { categoria: cat.value, final: v, historico: true }));
        });
        if (docs.length) await R.gravar('avaliacoes', docs, true);
        for (const u of ups) { const d = await R.enviarFicheiro('/api/anexos/' + f.id, { ficheiro: u.sc, categoria: 'Ficha de avaliação', descricao: 'Ficha de avaliação ' + u.ano, ano: u.ano }); R.dados.anexos.push(d); }
        if (ups.length) R.reindexar('anexos');
        R.aviso(`${docs.length} classificação(ões) e ${ups.length} digitalização(ões) registadas.`, 'ok');
      }
    }]
  });
  if (r) R.encaminhar();
};

/* Impressão da Ficha de Classificação Anual do Pessoal Docente (modelo da Resolução n.º 19/2019) */
R.htmlFichaDocente = function (a, f) {
  const def = R.SAD.docente; const p = (a.pontos || {}).s1 || {}; const c = R.calcSAD('docente', p); let letra = 0;
  const ant = R.dados.avaliacoes.find(x => x.funcionarioId === a.funcionarioId && +x.ano === +a.ano - 1 && x.final !== '' && x.final != null);
  const cl = a.final !== '' && a.final != null ? R.classificar(+a.final) : null;
  const e = R.esc;
  return R.cabecalhoDoc('FICHA DE CLASSIFICAÇÃO ANUAL DO PESSOAL DOCENTE') + `
   <p style="text-align:center;font-size:10pt;margin-top:-8px">(Resolução n.º 19/2019, de 21 de Novembro) – Ano lectivo de ${e(a.ano)}</p>
   <table><tr><th colspan="4" style="text-align:left">I. IDENTIFICAÇÃO DO AVALIADO</th></tr>
    <tr><td style="width:22%"><b>Nome</b></td><td colspan="3">${e(f.nome)}</td></tr>
    <tr><td><b>Carreira</b></td><td>${e(f.carreira || '')}</td><td style="width:20%"><b>Nível / escalão</b></td><td>${e(R.nivelEsc(f))}</td></tr>
    <tr><td><b>Escola</b></td><td>${e(R.local(f))}</td><td><b>Classe / disciplina</b></td><td>${e(f.disciplina || '')}</td></tr>
    <tr><td><b>Avaliador</b></td><td>${e(a.avaliador || '')}</td><td><b>Função</b></td><td>${e(a.funcaoAvaliador || '')}</td></tr></table>
   <table><tr><th style="text-align:left">II. FACTORES DE AVALIAÇÃO</th><th style="width:16%;text-align:center">Pontuação (0–20)</th></tr>
    ${def.grupos.map((g, gi) => `<tr><td colspan="2" style="background:#eef3f0"><b>Grupo ${g.g}: ${e(g.t)} (${Math.round(g.peso * 100)}%)</b></td></tr>${g.c.map((cr, ci) => { const v = p[gi + '-' + ci]; return `<tr><td>${String.fromCharCode(97 + letra++)}) ${e(cr)}</td><td style="text-align:center">${v !== '' && v != null ? R.num(+v, 1) : ''}</td></tr>`; }).join('')}
     <tr><td style="text-align:right"><i>Pontuação do Grupo ${g.g} = soma ÷ ${g.c.length} × ${String(g.peso).replace('.', ',')}</i></td><td style="text-align:center"><b>${c.grupos[gi] && c.completo ? R.num(c.grupos[gi].pond, 2) : c.grupos[gi] ? R.num(c.grupos[gi].pond, 2) : ''}</b></td></tr>`).join('')}
    <tr class="total"><td><b>CLASSIFICAÇÃO FINAL (Grupo I + Grupo II + Grupo III)</b></td><td style="text-align:center"><b>${a.final !== '' && a.final != null ? R.num(+a.final, 2) : ''}</b></td></tr>
    <tr><td><b>Menção</b> (19–20 Excelente · 17–18 Muito Bom · 14–16 Bom · 10–13 Regular · 0–9 Mau)</td><td style="text-align:center"><b>${cl ? cl.n : ''}</b></td></tr>
    <tr><td>Classificação obtida no ano anterior${ant ? ' (' + ant.ano + ')' : ''}</td><td style="text-align:center">${ant ? R.num(+ant.final, 2) : '–'}</td></tr></table>
   <table><tr><th style="text-align:left">III. COMENTÁRIOS</th></tr><tr><td style="height:60px;vertical-align:top"><b>Do avaliador:</b> ${e(a.comAval1 || a.comAval2 || '')}</td></tr><tr><td style="height:60px;vertical-align:top"><b>Do avaliado:</b> ${e(a.comAvd1 || a.comAvd2 || '')}</td></tr></table>
   <table style="border:0;margin-top:22px"><tr><td style="border:0;text-align:center;width:33%">O Avaliado<br><br>____________________<br><small>${e(f.nome)}</small></td><td style="border:0;text-align:center;width:33%">O Avaliador<br><br>____________________<br><small>${e(a.avaliador || '')}</small></td><td style="border:0;text-align:center">Homologo<br><br>____________________<br><small>${e(a.entidadeHomologacao || 'O Director da Escola')}</small><br><small>Data: ${R.fd(a.dataHomologacao)}</small></td></tr></table>
   <p class="peq">Documento confidencial. Gerado pelo SGRH-Marávia em ${R.extenso(R.hoje())}.</p>`;
};
(function () {
  const orig = R.imprimirSAD;
  R.imprimirSAD = async function (a, f) {
    if (!(R.SAD[a.categoria] || {}).anual) return orig(a, f);
    const r = await R.modal({ titulo: 'Ficha de Classificação Anual – ' + f.nome, largura: 'estreito', corpo: '<p style="margin-top:0">Escolha o formato.</p>', botoes: [{ l: 'Cancelar', v: null }, { l: '⬇ Word (.docx)', v: 'w' }, { l: '🖨 Imprimir / PDF', cls: 'prim', v: 'i' }] });
    if (r === 'i') R.imprimir(R.htmlFichaDocente(a, f), 'Ficha de classificação ' + a.ano + ' – ' + f.nome);
    if (r === 'w') R.baixarWord('Ficha de Classificacao Docente ' + a.ano + ' - ' + f.nome, R.htmlFichaDocente(a, f), 'Ficha de Classificação Anual do Pessoal Docente ' + a.ano, { assunto: 'Avaliação do desempenho do pessoal docente (Resolução n.º 19/2019)', palavras: 'Avaliação; Docente; Resolução 19/2019; ' + f.nome, categoria: 'Avaliação do desempenho' });
  };
})();

/* ---------------- Percurso editável ----------------
   Cada acontecimento do percurso abre o formulário correspondente: datas de carreira, colocação,
   habilitações e observações (campos da ficha), movimentos, avaliações, formação e ausências. */
(function () {
  const campos = k => R.camposFuncionario().filter(c => c.k && k.includes(c.k));
  R.editarParteFicha = async function (f, titulo, chaves, extra) {
    if (!R.pode('editar')) return;
    const r = await R.modal({ titulo: titulo + ' – ' + f.nome, largura: 'largo', corpo: (extra || '') + R.form(campos(chaves), f), aoAbrir: m => R.ligarEscolhaFunc && R.ligarEscolhaFunc(m), botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; await R.gravar('funcionarios', R.lerForm(m, f)); } }] });
    if (r) R.encaminhar();
  };
  const GRUPOS = {
    ingresso: ['Ingresso e provimento', ['dataIngresso', 'tipoProvimento', 'dataNomeacao', 'vta', 'dataPosse', 'fimContrato']],
    carreira: ['Carreira', ['carreira', 'dataCarreira', 'nivelTSU', 'escalaoTSU', 'dataNivel', 'dataEscalao', 'classe', 'escalao']],
    colocacao: ['Colocação', ['unidadeId', 'dataColocacao', 'funcao', 'sector', 'disciplina', 'relacaoQuadro']],
    habilitacoes: ['Habilitações', ['habLiterarias', 'habProfissionais', 'nivelAcademico', 'especialidade', 'instituicaoFormacao', 'anoConclusao', 'formacaoPedagogica', 'emFormacao', 'cursoEmFormacao']],
    observacoes: ['Observações', ['observacoes']],
    nascimento: ['Identificação', ['dataNasc', 'naturalidade', 'provinciaNat']]
  };
  const perc = R.sepFicha.percurso;
  R.sepFicha.percurso = function (c, f) {
    perc(c, f);
    if (!R.pode('editar')) return;
    const cart = c.querySelector('.cartao');
    const barra = document.createElement('div'); barra.className = 'accoes'; barra.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 12px';
    barra.innerHTML = `<button class="btn peq prim" data-pg="mov">${R.ic('plus', 'p')} Movimento ou Acto</button>` + Object.entries(GRUPOS).filter(([k]) => k !== 'nascimento').map(([k, [t]]) => `<button class="btn peq" data-pg="${k}">${R.ic('pencil', 'p')} ${t}</button>`).join('') + `<button class="btn peq" data-pg="form">${R.ic('graduation-cap', 'p')} Formação</button><button class="btn peq" data-pg="aus">${R.ic('clock', 'p')} Licença</button>`;
    cart.insertBefore(barra, cart.querySelector('.linha-tempo'));
    barra.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => {
      const k = b.dataset.pg;
      if (k === 'mov') return R.editarMovimento({ funcionarioId: f.id });
      if (k === 'form') return R.editarFormacao({ funcionarioId: f.id });
      if (k === 'aus') return R.editarAusencia({ funcionarioId: f.id });
      R.editarParteFicha(f, GRUPOS[k][0], GRUPOS[k][1]);
    });
    /* acontecimentos clicáveis */
    const mapa = { 'Nascimento': 'nascimento', 'Ingresso no Aparelho do Estado': 'ingresso', 'Visto do Tribunal Administrativo': 'ingresso', 'Nomeação': 'ingresso', 'Início de funções / posse': 'ingresso', 'Ingresso na carreira actual': 'carreira', 'Colocação actual': 'colocacao' };
    const movs = R.dados.movimentos.filter(m => m.funcionarioId === f.id);
    c.querySelectorAll('.linha-tempo .ev').forEach(ev => {
      const t = (ev.querySelector('b') || {}).textContent || '';
      let acc = null;
      if (mapa[t]) acc = () => R.editarParteFicha(f, GRUPOS[mapa[t]][0], GRUPOS[mapa[t]][1]);
      else if (/^Avaliação do desempenho (\d{4})/.test(t)) { const ano = t.match(/(\d{4})/)[1]; const a = R.dados.avaliacoes.find(x => x.funcionarioId === f.id && String(x.ano) === ano); if (a) acc = () => R.abrirAvaliacao(a.id); }
      else if (/^Formação: /.test(t)) { const x = R.dados.formacoes.find(z => z.funcionarioId === f.id && 'Formação: ' + z.titulo === t); if (x) acc = () => R.editarFormacao(x); }
      else { const dtxt = (ev.querySelector('small') || {}).textContent || ''; const m = movs.find(z => z.tipo === t && dtxt.startsWith(R.fd(z.dataEfeito || z.data))); if (m) acc = () => R.editarMovimento(m); else { const a = R.dados.ausencias.find(z => z.funcionarioId === f.id && z.tipo === t && dtxt.startsWith(R.fd(z.inicio))); if (a) acc = () => R.editarAusencia(a); } }
      if (acc) { ev.classList.add('editavel'); ev.title = 'Clique para editar'; ev.onclick = acc; }
    });
  };
})();

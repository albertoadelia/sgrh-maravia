/* SGRH-Marávia 2.9 – Assistente: ferramentas de redacção de documentos e relatórios.
   · Redigir um Documento (ofício, informação-proposta, despacho, nota interna, convocatória, acta, …)
   · Relatório com os Números (estatísticas sem nomes, calculadas neste computador)
   · Rever o Texto (ortografia anterior ao Acordo Ortográfico, «palavra-passe», travessão, tom formal)
   · Cada resposta pode ser guardada em Word (.docx, com o cabeçalho oficial) ou inserida no editor. */
(function () {
  const TIPOS = [
    ['Ofício', 'ofício dirigido a outra instituição, com número, referência, assunto, corpo e assinatura'],
    ['Informação-Proposta', 'informação-proposta interna ao superior hierárquico: assunto, enquadramento, análise, proposta e espaço para despacho'],
    ['Despacho', 'despacho do dirigente, com considerandos e decisão numerada'],
    ['Nota Interna', 'nota interna curta entre sectores'],
    ['Convocatória', 'convocatória para reunião com data, hora, local e agenda'],
    ['Acta de Reunião', 'acta com abertura, presenças, pontos da agenda, deliberações e encerramento'],
    ['Comunicado', 'comunicado aos funcionários'],
    ['Declaração', 'declaração de serviço (sem dados pessoais: use [nome] e [carreira] como campos a preencher)'],
    ['Guia de Marcha', 'guia de marcha (campos a preencher entre parênteses rectos)'],
    ['Requerimento (Modelo)', 'modelo de requerimento de um funcionário ao dirigente'],
    ['Plano de Actividades', 'plano de actividades em tabela: actividade, responsável, prazo, indicador'],
    ['Termo de Referência', 'termo de referência: contexto, objectivos, actividades, produtos, prazos'],
    ['Circular', 'circular às escolas e sectores'],
    ['Carta de Agradecimento', 'carta formal de agradecimento']
  ];
  const REGRAS = 'Escreva em português de Moçambique anterior ao Acordo Ortográfico (actual, acção, direcção, efectivo, projecto), use «palavra-passe» e nunca «senha», use o travessão «–» e não «—», títulos em Title Case, linguagem administrativa formal da Função Pública moçambicana. Não invente números de leis: quando não tiver a certeza, escreva [confirmar a legislação]. Campos a preencher entre parênteses rectos.';
  const instituicao = () => { const i = R.cfg.instituicao || {}; const sv = i.servico ? R.tituloPag(i.servico.toLowerCase()) : 'Serviço Distrital de Educação, Juventude e Tecnologia'; return sv + (i.sigla ? ' (' + i.sigla + ')' : ' de Marávia'); };

  R.assistEnviar = function (pergunta, contexto, nome) {
    R.abrirAssistente().then(() => {
      if (contexto) R.assist.doc = { nome: nome || 'dados', texto: contexto };
      const q = R.$('#ass-q'); q.value = pergunta; R.$('#ass-form').requestSubmit();
    });
  };

  /* estatísticas agregadas – só contagens, nunca nomes */
  R.estatisticasParaRelatorio = function (de, ate) {
    const fs = (R.dados.funcionarios || []), act = fs.filter(R.activo);
    const conta = (l, fn) => { const m = {}; l.forEach(x => { const k = fn(x) || 'Não indicado'; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join('; '); };
    const noP = d => d && d >= de && d <= ate;
    const mov = (R.dados.movimentos || []).filter(m => noP(m.data));
    const aus = (R.dados.ausencias || []).filter(a => noP(a.inicio));
    const prov = (R.dados.provasVida || []).filter(p => { const d = `${p.ano}-${String(p.mes).padStart(2, '0')}-01`; return d >= de.slice(0, 8) + '01' && d <= ate; });
    const faixa = f => { const i = R.idade(f); return !i ? '' : i < 30 ? 'menos de 30' : i < 40 ? '30–39' : i < 50 ? '40–49' : i < 60 ? '50–59' : '60 ou mais'; };
    const anoSeg = String(+ate.slice(0, 4) + 1);
    const apos = act.filter(f => (R.dataAposentacao(f) || '').startsWith(anoSeg)).length;
    return [
      `Instituição: ${instituicao()}. Período do relatório: ${R.fd(de)} a ${R.fd(ate)}.`,
      `Funcionários registados: ${fs.length}; em actividade: ${act.length} (mulheres ${act.filter(f => f.sexo === 'F').length}, homens ${act.filter(f => f.sexo === 'M').length}).`,
      `Por carreira: ${conta(act, f => f.carreira)}.`,
      `Por situação: ${conta(fs, f => f.situacao || (R.activo(f) ? 'Activo' : ''))}.`,
      `Por faixa etária: ${conta(act, faixa)}.`,
      `Por habilitações literárias: ${conta(act, f => f.habLiterarias)}.`,
      `Por local de trabalho (tipo): ${conta(act, f => { const u = R.porId('unidades', f.unidadeId); return u ? (u.tipo || 'Unidade') : 'Sem colocação'; })}.`,
      `Actos administrativos no período: ${mov.length}${mov.length ? ' – ' + conta(mov, m => m.tipo) + '; por estado: ' + conta(mov, m => m.estado) : ''}.`,
      `Ausências registadas no período: ${aus.length}${aus.length ? ' – ' + conta(aus, a => a.tipo) + '; dias: ' + aus.reduce((s, a) => s + (+a.dias || 0), 0) : ''}.`,
      `Provas de vida registadas no período: ${prov.length}.`,
      `Previsão de aposentações por limite de idade em ${anoSeg}: ${apos}.`
    ].join('\n');
  };

  R.redigirDocumento = function () {
    R.modal({
      titulo: 'Redigir um Documento', largura: 'medio',
      corpo: `<div>${R.form([{ k: 'tipo', l: 'Tipo de documento', t: 'select', op: () => TIPOS.map(t => [t[0], t[0]]), w: 3 }, { k: 'destino', l: 'Destinatário', w: 3, ph: 'por exemplo, Direcção Provincial de Educação' }, { k: 'assunto', l: 'Assunto', w: 6 }, { k: 'pontos', l: 'O que deve dizer (pontos, factos, datas)', t: 'textarea', w: 6 }, { k: 'base', l: 'Fundamento legal (se souber)', w: 6, ph: 'por exemplo, EGFAE, art. …' }], { tipo: 'Ofício' })}</div><p class="mudo">O assistente prepara o texto; depois pode inseri-lo no editor de documentos ou guardá-lo em Word com o cabeçalho oficial. Não escreva nomes nem números pessoais: use [nome].</p>`,
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Redigir', cls: 'prim', acc: m => { const v = R.lerForm(m); if (!v.assunto) { R.aviso('Indique o assunto.', 'aviso'); return false; } return v; } }]
    }).then(v => {
      if (!v) return; const t = TIPOS.find(x => x[0] === v.tipo) || TIPOS[0];
      R.assistEnviar(`Redige um ${t[0]} (${t[1]}) do ${instituicao()}${v.destino ? ' para ' + v.destino : ''}. Assunto: ${v.assunto}.${v.pontos ? ' Conteúdo a incluir: ' + v.pontos + '.' : ''}${v.base ? ' Fundamento legal indicado: ' + v.base + '.' : ''} ${REGRAS} Entregue só o documento, pronto a usar.`);
    });
  };

  R.relatorioComNumeros = function () {
    const ano = new Date().getFullYear();
    R.modal({
      titulo: 'Relatório com os Números', largura: 'medio',
      corpo: `<div>${R.form([{ k: 'tipo', l: 'Relatório', t: 'select', op: () => [['Relatório Mensal de Actividades da Repartição', 'Mensal de actividades'], ['Relatório Trimestral', 'Trimestral'], ['Relatório Semestral', 'Semestral'], ['Relatório Anual de Recursos Humanos', 'Anual de Recursos Humanos'], ['Balanço do Efectivo', 'Balanço do efectivo'], ['Informação sobre a Prova de Vida', 'Prova de vida']].map(x => [x[0], x[1]]), w: 6 }, { k: 'de', l: 'De', t: 'date', w: 3 }, { k: 'ate', l: 'Até', t: 'date', w: 3 }, { k: 'extra', l: 'Actividades realizadas e dificuldades (texto livre)', t: 'textarea', w: 6 }], { tipo: 'Relatório Mensal de Actividades da Repartição', de: ano + '-01-01', ate: R.hoje() })}</div><p class="mudo">Os números são calculados neste computador e enviados ao assistente só como contagens – nenhum nome sai do programa.</p>`,
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Preparar o Relatório', cls: 'prim', acc: m => R.lerForm(m) }]
    }).then(v => {
      if (!v) return;
      const est = R.estatisticasParaRelatorio(v.de || ano + '-01-01', v.ate || R.hoje());
      R.assistEnviar(`Prepara o «${v.tipo}» com base nos números anexados (não altere os números e não invente outros). Estrutura: 1. Introdução; 2. Efectivo e Caracterização; 3. Actos Administrativos e Movimentos; 4. Assiduidade e Prova de Vida; 5. Actividades Realizadas; 6. Dificuldades; 7. Propostas; 8. Conclusão. Inclua tabelas em Markdown onde ajudar.${v.extra ? ' Actividades e dificuldades indicadas: ' + v.extra + '.' : ''} ${REGRAS}`, est, 'números do período (sem nomes)');
    });
  };

  R.reverTexto = function () {
    const ed = R.editorAberto();
    if (ed) return R.assistEnviar(`Revê o documento aberto: corrige a ortografia para o português anterior ao Acordo Ortográfico, a pontuação, a concordância e o tom administrativo. ${REGRAS} Devolve o texto completo corrigido e, no fim, uma lista curta das alterações.`);
    R.modal({ titulo: 'Rever o Texto', largura: 'medio', corpo: `<textarea id="rv-t" rows="10" style="width:100%" placeholder="Cole aqui o texto a rever"></textarea>`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Rever', cls: 'prim', acc: m => m.querySelector('#rv-t').value.trim() || false }] })
      .then(t => { if (t) R.assistEnviar(`Revê este texto (ortografia, pontuação, concordância e tom administrativo). ${REGRAS} Devolve o texto corrigido e uma lista curta das alterações.`, t, 'texto colado'); });
  };

  /* barra de ferramentas no painel do assistente + «Guardar em Word» em cada resposta */
  const montar = R.montarAssistente;
  R.montarAssistente = function () {
    const ja = !!R.$('#assist-fab'); montar.apply(this, arguments); if (ja) return;
    const pain = R.$('#assist-painel'); if (!pain) return;
    const barra = document.createElement('div'); barra.className = 'ass-ferr';
    barra.innerHTML = `<button type="button" data-f="doc">${R.ic('file-text', 'p')} Redigir um Documento</button><button type="button" data-f="rel">${R.ic('chart-column', 'p')} Relatório com os Números</button><button type="button" data-f="rev">${R.ic('pen-line', 'p')} Rever o Texto</button>`;
    pain.querySelector('#ass-fio').before(barra);
    barra.onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; ({ doc: R.redigirDocumento, rel: R.relatorioComNumeros, rev: R.reverTexto })[b.dataset.f](); };
    pain.addEventListener('click', e => {
      const w = e.target.closest('[data-word]'); if (!w) return;
      const m = (R.assist.hist || [])[+w.dataset.word]; if (!m) return;
      const tit = ((m.texto.match(/^#+\s*(.+)$/m) || [])[1] || 'Documento do Assistente').replace(/[*_]/g, '').slice(0, 80);
      R.baixarWord(tit, `${R.cabecalhoDoc ? R.cabecalhoDoc(tit.toUpperCase()) : ''}<div class="doc">${R.markdown(m.texto)}</div>`, tit, { assunto: tit, comentarios: 'Preparado com o Assistente do SGRH-Marávia e revisto pelo utilizador.' });
    });
  };
  const pintar = R.pintarAssistente;
  R.pintarAssistente = function () {
    pintar.apply(this, arguments);
    document.querySelectorAll('#ass-fio [data-copiar]').forEach(b => { if (b.parentNode.querySelector('[data-word]')) return; const w = document.createElement('button'); w.type = 'button'; w.className = 'ass-copiar ass-word'; w.dataset.word = b.dataset.copiar; w.title = 'Guardar em Word (.docx, com o cabeçalho oficial)'; w.innerHTML = R.ic('file-text', 'p'); b.parentNode.appendChild(w); });
  };
})();

/* SGRH-Marávia 2.14 – Bloco E: documentos emitidos a partir das folhas de salários, com código QR verificável.
   • Recibo de Pagamento de Salário, Declaração de Rendimento Mensal, Comprovativo de Contagem de Tempo e
     Comunicação de Enquadramento Provisório na TSU (além da declaração para crédito e da evolução salarial).
   • Cada documento recebe um número do Livro de Documentos e um código de verificação; o código QR leva o
     número e o código. Em «Verificar Documento» confirma-se que foi emitido aqui (e, se quiser, o valor líquido).
   • No registo NÃO ficam valores nem o texto do documento: só o tipo, o mês, a pessoa e uma impressão (hash)
     dos valores principais – assim a verificação não revela dados reservados.
   Autor: Alberto Adélia Manhice */
(function () {
  const SITE = () => (R.cfg && R.cfg.enderecoWeb) || 'https://albertoadelia.github.io/sgrh-maravia/';
  R.carregarQR = () => window.qrcode ? Promise.resolve() : new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = ok; s.onerror = () => erro(new Error('Não foi possível carregar o gerador de códigos QR.')); document.head.appendChild(s); });
  R.qrPng = async function (texto, px = 600) {
    await R.carregarQR();
    const q = qrcode(0, 'M'); q.addData(texto); q.make();
    const n = q.getModuleCount(), marg = 4, tam = Math.max(1, Math.floor(px / (n + marg * 2)));
    const cv = document.createElement('canvas'); cv.width = cv.height = tam * (n + marg * 2);
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + marg) * tam, (r + marg) * tam, tam, tam);
    return cv.toDataURL('image/png');
  };
  const sha = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), b => b.toString(16).padStart(2, '0')).join('');
  const codigoAleat = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = new Uint8Array(8); crypto.getRandomValues(b); return Array.from(b, x => a[x % a.length]).join(''); };
  const normValor = v => (Math.round((+v || 0) * 100) / 100).toFixed(2);

  /* Regista a emissão no Livro de Documentos e devolve {numero, codigo, qr, url} */
  R.registarEmissao = async function ({ tipo, titulo, f, mes, valores }) {
    const num = R.proximoNumeroDoc({ id: 'emissao-' + tipo, t: titulo }); const codigo = codigoAleat();
    const impressao = valores ? await sha([num.numero, codigo, f ? f.id : '', mes || '', ...valores.map(normValor)].join('|')) : '';
    const reg = { modelo: 'emissao-' + tipo, titulo, serie: num.serie, numero: num.numero, seq: num.seq, ano: num.ano, data: R.hoje(), hora: new Date().toTimeString().slice(0, 5), funcionarioId: f ? f.id : '', funcionarioNome: f ? f.nome : '', mes: mes || '', verificacao: codigo, impressaoValores: impressao, nValores: valores ? valores.length : 0, emitidoPor: (R.eu && R.eu.nome) || '', reservado: !!valores };
    await R.gravar('documentos', reg, true);
    const url = SITE() + '#/verificar?n=' + encodeURIComponent(num.numero) + '&c=' + codigo;
    return { numero: num.numero, codigo, url, qr: await R.qrPng(url) };
  };
  R.blocoVerificacao = e => `<table style="width:100%;border:0;margin-top:14px"><tr><td style="border:0;width:120px;vertical-align:top">${e.qr ? `<img src="${e.qr}" alt="Código QR de verificação" style="width:110px;height:110px">` : '<div style="width:104px;height:104px;border:1px dashed #999;font-size:8pt;text-align:center;padding-top:36px">código QR ao emitir</div>'}</td><td style="border:0;vertical-align:middle;font-size:9.5pt;color:#333">Documento n.º <b>${R.esc(e.numero)}</b> · código de verificação <b>${R.esc(e.codigo)}</b><br>Emitido pelo SGRH-Marávia em ${R.extenso(R.hoje())}. Para confirmar a autenticidade, leia o código QR ou abra «Verificar Documento» no SGRH-Marávia e indique o número e o código.</td></tr></table>`;

  /* ---------------- dados comuns ---------------- */
  const inst = () => R.cfg.instituicao || {};
  const orgTexto = r => r && r.organico ? r.organico + ' – ' + (r.unidadeFolha || '') : ((inst().servico || 'Serviço Distrital de Educação, Juventude e Tecnologia de Marávia'));
  const catTexto = f => [f.carreira, f.classe ? 'Classe ' + f.classe : '', f.escalao ? 'Escalão ' + f.escalao : '', f.nivelTSU ? 'Nível ' + f.nivelTSU + (f.escalaoTSU ? ', escalão ' + f.escalaoTSU : '') + ' da TSU' : ''].filter(Boolean).join(', ');
  // 2.14.2 (85): cabeçalho completo em todos os documentos emitidos – as quatro linhas institucionais
  const cab = (tit, sub) => `<div style="text-align:center;line-height:1.2">${R.cfg.semEmblema ? '' : '<img src="emblema.png" alt="Emblema da República de Moçambique" style="height:72px"><br>'}${R.esc(inst().republica || 'República de Moçambique')}<br>${R.esc(inst().provincia || 'Província de Tete')}<br>${R.esc(inst().governo || 'Governo do Distrito de Marávia')}<br><b>${R.esc((inst().servico || 'Serviço Distrital de Educação, Juventude e Tecnologia de Marávia').toUpperCase())}</b>${inst().reparticao ? '<br>' + R.esc(R.tituloPag(inst().reparticao.toLowerCase())) : ''}${sub ? '<br>' + R.esc(sub) : ''}<div style="font-size:15pt;margin-top:10px">${R.esc(tit)}</div></div>`;
  const ass = () => `<p style="text-align:center;margin-top:18px">${R.esc(inst().local || 'Marávia')}, ${R.extenso(R.hoje())}</p><p style="text-align:center;margin-top:18px">${R.esc(inst().cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}</p><p style="text-align:center;margin-top:34px">_________________________________</p><p style="text-align:center;margin:0">${R.nomeAss(inst(), 'chefeRH')}</p>`;
  const props = (tit, f, extra = {}) => Object.assign({ assunto: tit, palavras: ['SGRH-Marávia', tit.toLowerCase(), f ? f.nome : 'vários funcionários', 'código QR'].join('; '), categoria: 'Remunerações (reservado)', comentarios: 'Emitido pelo SGRH-Marávia a partir das folhas de salários; documento com código QR de verificação.', descricao: tit + (f ? ' – ' + f.nome : '') }, extra);

  /* ---------------- Recibo de Pagamento de Salário (paisagem, como o recibo do Portal FAE) ----------------
     2.14.2 (73a): fiel ao modelo anexado – orgânico, código da ordem de pagamento e data no cabeçalho;
     DUAS tabelas lado a lado, separadas por um espaço ao meio (Abonos à esquerda, Descontos à direita),
     cada uma só com as suas linhas e o seu total, sem linhas vazias a continuar no lado mais curto;
     por baixo, a tabela de somatório: Total de Abonos, Total de Descontos e Salário Líquido. */
  R.htmlRecibo = (f, r, e) => {
    const lado = (tit, linhas, total) => `<td style="border:0;width:50%;vertical-align:top;padding:0"><table style="margin:0"><thead><tr><th>${tit}</th><th class="num">Valor</th></tr></thead><tbody>${linhas.map(([l, v]) => `<tr><td>${R.esc(l)}</td><td class="num">${R.num(v, 2)}</td></tr>`).join('')}<tr class="total"><td><b>Total de ${tit}</b></td><td class="num"><b>${R.num(total, 2)}</b></td></tr></tbody></table></td>`;
    const ab = (r.abonos || []).map(a => [(a.codigo ? a.codigo + ' – ' : '') + a.descricao, a.valor]);
    const de = (r.descontos || []).map(d => [(d.codigo ? d.codigo + ' – ' : '') + d.descricao, d.valor]);
    const qr = e.qr ? `<img src="${e.qr}" alt="Código QR de verificação" style="width:88px;height:88px">` : '';
    return `<div class="doc"><table style="width:100%;border:0;margin:0"><tr><td style="border:0;width:100px"></td><td style="border:0">${cab('Recibo de Pagamento de Salário')}</td><td style="border:0;width:100px;text-align:right;vertical-align:top">${qr}</td></tr></table>
      <table style="margin-top:6px"><tbody><tr><td style="width:40%"><small>Ano/Mês da Folha</small><br><b>${R.esc(String(r.mes || '').replace('-', '/'))}</b> (${R.esc(R.mesExtenso(r.mes))})</td><td><small>Data de pagamento</small><br>${R.fd(r.dataPagamento) || '—'}</td><td><small>Código da ordem de pagamento</small><br>${R.esc(r.ordem || '—')}</td></tr>
      <tr><td><small>NUIT</small><br>${R.esc(f.nuit || r.nuit || '')}</td><td colspan="2"><small>Nome</small><br><b>${R.esc(f.nome)}</b></td></tr>
      <tr><td><small>NIB</small><br>${R.esc(r.nib || f.nib || '—')}</td><td colspan="2"><small>Orgânico</small><br>${R.esc(orgTexto(r))}</td></tr></tbody></table>
      <p style="text-align:center;font-weight:bold;margin:10px 0 4px">Detalhes dos Abonos e Descontos</p>
      <table style="width:100%;border:0;margin:0"><tr>${lado('Abonos', ab, r.totalAbonos)}<td style="border:0;width:14px"></td>${lado('Descontos', de, r.totalDescontos)}</tr></table>
      <table style="margin-top:8px"><tbody><tr class="total"><td>Total de Abonos: <b>${R.num(r.totalAbonos, 2)}</b></td><td>Total de Descontos: <b>${R.num(r.totalDescontos, 2)}</b></td><td>Salário Líquido: <b>${R.num(r.liquido, 2)} MT</b></td></tr></tbody></table>
      <p style="font-size:8.5pt;color:#444;margin-top:4px">Valores em meticais. Fonte: ${R.esc((r.origem || 'Folha de salários (e-CAF)').replace(/^F/, 'f'))} de ${R.esc(R.mesExtenso(r.mes))}. Documento n.º <b>${R.esc(e.numero)}</b> · código de verificação <b>${R.esc(e.codigo)}</b> – confirme em «Verificar Documento» no SGRH-Marávia ou leia o código QR.</p></div>`;
  };
  R.emitirRecibos = async function (lista) { // [{f, r}]
    if (!R.pode('remuneracoes')) { R.aviso('Área reservada: emitir recibos precisa do acesso «Remunerações».', 'erro'); return; } // 2.14.2 (76)
    if (!lista.length) return R.aviso('Sem recibos para emitir.', 'erro');
    const partes = [];
    for (const { f, r } of lista) { const e = await R.registarEmissao({ tipo: 'recibo', titulo: 'Recibo de Pagamento de Salário', f, mes: r.mes, valores: [r.totalAbonos, r.totalDescontos, r.liquido] }); partes.push(R.htmlRecibo(f, r, e)); }
    R.registarAuditoria && R.registarAuditoria('emitir', 'Remunerações (reservado): ' + lista.length + ' recibo(s) de ' + R.uniq(lista.map(x => x.r.mes)).join(', '));
    const um = lista.length === 1;
    const nome = um ? 'Recibo ' + lista[0].r.mes + ' - ' + lista[0].f.nome : 'Recibos ' + R.uniq(lista.map(x => x.r.mes)).join(' ') + ' (' + lista.length + ')';
    await R.baixarWord(nome, partes.join('<div class="quebra"></div>'), um ? 'Recibo de Pagamento de Salário – ' + lista[0].f.nome : 'Recibos de Pagamento de Salário', props('Recibo de Pagamento de Salário', um ? lista[0].f : null, { paisagem: true }));
  };

  /* ---------------- Declaração de Rendimento Mensal ---------------- */
  R.htmlDeclRendimento = (f, r, e) => `<div class="doc">${cab('Declaração de Rendimento Mensal')}
    <p style="text-align:justify;margin-top:16px">Para os devidos efeitos, declara-se que ${R.sr(f)} <b>${R.esc(f.nome)}</b>, portador${f.sexo === 'F' ? 'a' : ''} do NUIT ${R.esc(f.nuit || r.nuit || '__________')}, é funcionári${f.sexo === 'F' ? 'a' : 'o'} afect${f.sexo === 'F' ? 'a' : 'o'} à unidade orgânica ${R.esc(orgTexto(r))}, com a categoria/função de ${R.esc(catTexto(f) || '__________')}${f.tipoProvimento ? ', por vinculação de ' + R.esc(f.tipoProvimento) : ''}${f.vta ? ', com visto do Tribunal Administrativo de ' + R.fd(f.vta) : ''}${f.fimContrato ? ', com contrato até ' + R.fd(f.fimContrato) : ''}, e aufere um salário com o seguinte detalhe, referente a ${R.esc(R.mesExtenso(r.mes))}:</p>
    <table style="width:70%;margin:10px auto"><tbody><tr><td>Total de Abonos</td><td class="num">${R.num(r.totalAbonos, 2)}</td></tr><tr><td>Total de Descontos</td><td class="num">${R.num(r.totalDescontos, 2)}</td></tr><tr class="total"><td><b>Total Líquido</b></td><td class="num"><b>${R.num(r.liquido, 2)}</b></td></tr></tbody></table>
    <p style="text-align:justify">O salário líquido corresponde a ${R.porExtenso(r.liquido)}. Por ser verdade e ter sido solicitada, passa-se a presente declaração, que vai assinada e autenticada com o carimbo a óleo em uso neste Serviço.</p>${ass()}${R.blocoVerificacao(e)}</div>`;

  /* ---------------- Comprovativo de Contagem de Tempo ---------------- */
  R.htmlComprovativoTempo = (f, e, ate) => {
    const c = R.contagemTempo(f, ate) || null; const z = { a: 0, m: 0, d: 0 };
    const nInj = (R.dados.ausencias || []).filter(x => x.funcionarioId === f.id && /injustificad/i.test(x.tipo || '')).length;
    const nLic = (R.dados.ausencias || []).filter(x => x.funcionarioId === f.id && /licen[çc]a sem vencimento|licen[çc]a ilimitada/i.test(x.tipo || '')).length;
    const idApos = f.dataNasc ? (+String(f.dataNasc).slice(0, 4) + (+(R.cfg.idadeAposentacao) || 65)) : '';
    const amd = x => x ? `${x.a || 0} anos, ${x.m || 0} meses e ${x.d || 0} dias` : '—';
    return `<div class="doc">${cab('Comprovativo de Contagem de Tempo')}
      <table style="margin-top:14px"><tbody><tr><td style="width:38%">Data de emissão</td><td>${R.extenso(R.hoje())}</td></tr><tr><td>Orgânico de vinculação</td><td>${R.esc(orgTexto(f.folhaSalario))}</td></tr><tr><td>Início da contagem</td><td>${c ? R.fd(c.inicio) : '—'}</td></tr><tr><td>Fim da contagem</td><td>${c ? R.fd(c.fim) : '—'}</td></tr></tbody></table>
      <p style="font-weight:bold;margin:12px 0 4px">Dados Pessoais</p>
      <table><tbody><tr><td style="width:22%">NUIT</td><td>${R.esc(f.nuit || '')}</td><td style="width:22%">Classe/Categoria</td><td>${R.esc(f.classe ? 'Classe ' + f.classe : (f.nivelTSU ? 'Nível ' + f.nivelTSU + ' da TSU' : '—'))}</td></tr><tr><td>Nome</td><td><b>${R.esc(f.nome)}</b></td><td>Escalão</td><td>${R.esc(f.escalao || f.escalaoTSU || '—')}</td></tr><tr><td>Data de nascimento</td><td>${R.fd(f.dataNasc) || '—'}</td><td>Carreira</td><td>${R.esc(f.carreira || '—')}</td></tr></tbody></table>
      <p style="font-weight:bold;margin:12px 0 4px">Detalhes da Contagem de Tempo</p>
      <table><tbody><tr><td>Tempo de desconto por licenças</td><td>${c ? amd(nLic ? c.descontoAMD : z) : '—'} (número de licenças – ${nLic})</td></tr>
      <tr><td>Tempo de desconto por faltas</td><td>${c ? amd(nLic ? z : c.descontoAMD) : '—'} (número de faltas injustificadas – ${nInj})</td></tr>
      <tr><td>Tempo de serviço efectivo</td><td><b>${c ? amd(c.efectivo) : '—'}</b></td></tr>
      <tr><td>Tempo de serviço para efeitos de aposentação</td><td><b>${c ? amd(c.efectivo) : '—'}</b></td></tr>
      <tr><td>Ano previsto para a aposentação por idade</td><td>${idApos || '—'}</td></tr></tbody></table>
      <p style="font-size:9pt;color:#444">Contagem feita pelo SGRH-Marávia a partir das datas da ficha (ingresso, contrato, nomeações) e da Assiduidade. Confira com os documentos originais.</p>${ass()}${R.blocoVerificacao(e)}</div>`;
  };

  /* ---------------- Comunicação de Enquadramento Provisório na TSU ---------------- */
  R.htmlEnquadramentoTSU = (f, e, x = {}) => {
    const idade = f.dataNasc ? R.anosEntre(f.dataNasc) : '';
    const anosAP = f.dataIngresso ? R.anosEntre(f.dataIngresso) : '', anosCar = f.dataCarreira ? R.anosEntre(f.dataCarreira) : '';
    const nv = x.nivel || f.nivelTSU, es = x.escalao || f.escalaoTSU;
    return `<div class="doc">${cab('', '')}
      <p style="margin-top:14px"><b>ASSUNTO: COMUNICAÇÃO DE ENQUADRAMENTO PROVISÓRIO NA TABELA SALARIAL ÚNICA</b></p>
      <p style="text-align:justify">${f.sexo === 'F' ? 'Exma. Sra.' : 'Exmo. Sr.'} <b>${R.esc(f.nome)}</b>, com NUIT ${R.esc(f.nuit || '__________')}${idade !== '' ? ', de ' + idade + ' anos de idade' : ''}${anosAP !== '' ? ', ' + anosAP + ' anos de serviço na Administração Pública' : ''}${anosCar !== '' ? ', ' + anosCar + ' anos na Carreira de ' + R.esc(f.carreira || '') : f.carreira ? ', da Carreira de ' + R.esc(f.carreira) : ''}${f.nivelAcademico ? ', com o nível académico de ' + R.esc(f.nivelAcademico) : ''}, vinculad${f.sexo === 'F' ? 'a' : 'o'} ao ${R.esc(orgTexto(f.folhaSalario))}: como resultado do enquadramento, ${x.pontuacao ? 'foi-lhe atribuída a pontuação de ' + R.esc(x.pontuacao) + ' e, por conseguinte, ' : ''}fica enquadrad${f.sexo === 'F' ? 'a' : 'o'}, provisoriamente, no <b>nível ${R.esc(nv || '___')}, escalão ${R.esc(es || '___')}</b> da Tabela Salarial Única${nv && es && R.salario && R.salario(nv, es) ? ', a que corresponde o vencimento de ' + R.mt(R.salario(nv, es)) : ''}.</p>
      <p style="text-align:justify">Nos termos do número 4 do artigo 11 do Decreto n.º 29/2022, de 9 de Junho, ${R.sr(f)} ${R.esc(f.nome)} tem um prazo de 15 dias, a partir da data de recepção desta comunicação, para apresentar, por escrito e com os documentos que a fundamentam, a sua reclamação.</p>${ass()}${R.blocoVerificacao(e)}</div>`;
  };

  const escolherMes = (l, tit) => R.modal({ titulo: tit, largura: 'estreito', corpo: `<div class="form"><div class="campo w6"><label>Mês da folha</label><select id="em-mes">${l.slice().reverse().map(r => `<option value="${R.esc(r.id)}">${R.esc(R.mesExtenso(r.mes))}</option>`).join('')}</select></div></div>`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Emitir', cls: 'prim', acc: m => m.querySelector('#em-mes').value }] });
  R.emitirDocRem = async function (tipo, f, l) {
    try {
      // 2.14.2 (76): quem emite – os documentos com valores (recibo, rendimento) só com o acesso
      // «Remunerações»; a Contagem de Tempo e a Comunicação na TSU, também a equipa de RH; tudo no
      // Livro de Documentos e na Auditoria (o registo do Livro não guarda valores reservados)
      if ((tipo === 'recibo' || tipo === 'rendimento') && !R.pode('remuneracoes')) { R.aviso('Área reservada: emitir este documento precisa do acesso «Remunerações».', 'erro'); return; }
      if ((tipo === 'tempo' || tipo === 'enq') && !(R.pode('remuneracoes') || R.pode('editar'))) { R.aviso('Só a equipa de Recursos Humanos emite este documento.', 'erro'); return; }
      if (tipo === 'tempo' || tipo === 'enq') {
        let x = {};
        if (tipo === 'enq') { x = await R.modal({ titulo: 'Comunicação de Enquadramento na TSU', largura: 'estreito', corpo: R.form([{ k: 'nivel', l: 'Nível da TSU', w: 2 }, { k: 'escalao', l: 'Escalão', w: 2 }, { k: 'pontuacao', l: 'Pontuação (se houver)', w: 2 }], { nivel: f.nivelTSU || '', escalao: f.escalaoTSU || '' }), botoes: [{ l: 'Cancelar', v: null }, { l: 'Emitir', cls: 'prim', acc: m => R.lerForm(m) }] }); if (!x || x === true) return; }
        const tit = tipo === 'tempo' ? 'Comprovativo de Contagem de Tempo' : 'Comunicação de Enquadramento Provisório na TSU';
        const e = await R.registarEmissao({ tipo, titulo: tit, f });
        const html = tipo === 'tempo' ? R.htmlComprovativoTempo(f, e) : R.htmlEnquadramentoTSU(f, e, x);
        R.registarAuditoria && R.registarAuditoria('emitir', 'Recursos Humanos: ' + tit + ' de ' + f.nome);
        return R.baixarWord(tit + ' - ' + f.nome, html, tit + ' – ' + f.nome, props(tit, f, { categoria: 'Recursos Humanos', comentarios: 'Emitido pelo SGRH-Marávia a partir da ficha do funcionário; documento com código QR de verificação.' }));
      }
      if (!l || !l.length) return R.aviso('Este funcionário ainda não tem meses guardados (carregue as folhas de salários).', 'erro');
      const id = l.length === 1 ? l[0].id : await escolherMes(l, tipo === 'recibo' ? 'Recibo de Pagamento de Salário' : 'Declaração de Rendimento Mensal'); if (!id || id === true) return;
      const r = l.find(x => x.id === id);
      if (tipo === 'recibo') return R.emitirRecibos([{ f, r }]);
      const e = await R.registarEmissao({ tipo: 'rendimento', titulo: 'Declaração de Rendimento Mensal', f, mes: r.mes, valores: [r.totalAbonos, r.totalDescontos, r.liquido] });
      R.registarAuditoria && R.registarAuditoria('emitir', 'Remunerações (reservado): Declaração de Rendimento Mensal de ' + f.nome + ' (' + r.mes + ')');
      await R.baixarWord('Declaracao de Rendimento ' + r.mes + ' - ' + f.nome, R.htmlDeclRendimento(f, r, e), 'Declaração de Rendimento Mensal – ' + f.nome, props('Declaração de Rendimento Mensal', f));
    } catch (er) { R.erro(er); }
  };
  // os modelos sem valores salariais ficam também em Documentos e Modelos (para toda a equipa de RH)
  if (R.MODELOS) R.MODELOS.push(
    { id: 'comprovativoTempo', t: 'Comprovativo de Contagem de Tempo (com código QR)', ic: '⏳', campos: [], emitir: f => R.emitirDocRem('tempo', f), html: (f) => R.htmlComprovativoTempo(f, { numero: '(atribuído ao emitir)', codigo: '—', qr: '' }) },
    { id: 'enquadramentoTSU', t: 'Comunicação de Enquadramento Provisório na TSU (com código QR)', ic: '📊', campos: [], emitir: f => R.emitirDocRem('enq', f), html: (f) => R.htmlEnquadramentoTSU(f, { numero: '(atribuído ao emitir)', codigo: '—', qr: '' }) }
  );

  /* ---------------- Verificar Documento ---------------- */
  R.rota('/verificar', function (el) {
    const q = new URLSearchParams((location.hash.split('?')[1] || ''));
    el.innerHTML = R.cabPagina('Verificar Documento', 'Confirme se um documento com código QR foi emitido pelo SGRH-Marávia: leia o código QR com a câmara, carregue uma fotografia ou PDF com o código, ou escreva o número e o código impressos no documento.') +
      `<div class="grelha g2"><div class="cartao"><div class="form">
        <div class="campo w3"><label>N.º do documento</label><input id="vf-n" value="${R.esc(q.get('n') || '')}" placeholder="ex.: 012/RRH/SDEJT-M/2026"></div>
        <div class="campo w3"><label>Código de verificação</label><input id="vf-c" value="${R.esc(q.get('c') || '')}" placeholder="8 letras e algarismos" style="text-transform:uppercase"></div>
        <div class="campo w6"><label>Valor líquido impresso (opcional – só para recibos e declarações de rendimento)</label><input id="vf-v" inputmode="decimal" placeholder="ex.: 15 553,84"></div></div>
        <div class="accoes" style="justify-content:flex-start;margin-top:8px"><button class="btn prim" id="vf-ok">${R.ic('badge-check')} Verificar</button><button class="btn" id="vf-cam">${R.ic('qr-code')} Ler com a Câmara</button><button class="btn" id="vf-ficb">${R.ic('file-up')} Ler de um Ficheiro (imagem ou PDF)</button><input type="file" id="vf-fic" accept="image/*,.pdf" hidden data-sem-zona></div>
        <video id="vf-vid" playsinline muted style="display:none;width:100%;max-height:300px;margin-top:10px;border-radius:10px"></video><canvas id="vf-cv" style="display:none"></canvas></div>
        <div class="cartao" id="vf-res"><p class="mudo">O resultado aparece aqui.</p></div>
        <div class="cartao" id="vf-hist" style="margin-top:14px"><div class="vazio">A carregar o histórico…</div></div></div>`;
    // 2.14.1 (pedido 77): leitor de QR embutido (jsQR, Apache-2.0) – funciona no computador e no telemóvel
    R.carregarJsQR = () => window.jsQR ? Promise.resolve() : new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'vendor/jsqr.min.js'; s.onload = () => ok(); s.onerror = () => mal(new Error('Não foi possível carregar o leitor de código QR.')); document.head.appendChild(s); });
    const lerQRDeCanvas = async cv => { await R.carregarJsQR(); const ctx = cv.getContext('2d', { willReadFrequently: true }); const d = ctx.getImageData(0, 0, cv.width, cv.height); const r = window.jsQR(d.data, cv.width, cv.height, { inversionAttempts: 'attemptBoth' }); return r ? r.data : ''; };
    const aplicarQR = async txt => { try { const u = new URL(txt, location.href); const p = new URLSearchParams(u.hash.split('?')[1] || u.search || ''); if (!p.get('n') && !p.get('c')) return false; R.$('#vf-n').value = p.get('n') || ''; R.$('#vf-c').value = p.get('c') || ''; verificar(); return true; } catch (e) { return false; } };
    // 2.14.2 (74): verificação pública mínima – sem sessão, pergunta ao serviço da Repartição e
    // mostra SÓ a autenticidade, o tipo, a data e a entidade emissora (nunca nomes nem valores)
    const urlScriptPublico = () => { try { return atob((window.SGRH_WEB && window.SGRH_WEB.s) || '').split('').reverse().join(''); } catch (e) { return ''; } };
    const verificarPublico = async (n, c) => {
      try {
        if (window.SGRH_WEB && window.SGRH_WEB.s) {
          const r = await fetch(urlScriptPublico(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accao: 'verificar_doc', numero: n, codigo: c }) });
          const o = await r.json();
          return o && o.ok ? { tipo: o.tipo, data: o.data, entidade: o.entidade } : null;
        }
        const r = await fetch('/api/verificar-publico?n=' + encodeURIComponent(n) + '&c=' + encodeURIComponent(c));
        const o = await r.json();
        return o && o.ok ? { tipo: o.tipo, data: o.data, entidade: o.entidade } : null;
      } catch (e) { return null; }
    };
    const verificar = async () => {
      const n = R.$('#vf-n').value.trim(), c = R.$('#vf-c').value.trim().toUpperCase(), v = R.$('#vf-v').value.trim();
      const res = R.$('#vf-res'); if (!n || !c) { res.innerHTML = '<div class="caixa-info aviso">Indique o número e o código.</div>'; return; }
      const procurar = () => (R.dados.documentos || []).find(x => x.numero === n && x.verificacao === c);
      let d = procurar();
      // 2.14.2 (84): antes de dizer «não confere», sincroniza e procura outra vez – um documento
      // acabado de emitir noutro computador pode ainda não ter chegado a este aparelho
      if (!d) {
        res.innerHTML = `<div class="caixa-info">${R.ic('loader', 'p roda')} A sincronizar e a procurar outra vez…</div>`; R.iconizar(res);
        try { await R.carregarTudo(); } catch (e) { }
        try { await R.sincronizarAgora && R.sincronizarAgora(); } catch (e) { }
        d = procurar();
      }
      if (!d) {
        // 2.14.2 (74): verificação pública mínima, sem sessão nem dados pessoais
        const pub = await verificarPublico(n, c);
        if (pub) {
          res.innerHTML = `<div class="caixa-info ok">${R.ic('badge-check')} <b>Documento autêntico</b> (verificação pública mínima, sem dados pessoais).</div>` +
            R.dlDados([['Documento', R.esc(pub.tipo || 'Documento emitido pelo SGRH-Marávia')], ['Emitido em', R.fd(pub.data) || '—'], ['Entidade emissora', R.esc(pub.entidade || 'SDEJT de Marávia')]]) +
            '<p class="mudo">Para ver o funcionário, o mês e a conferência do valor, entre com a sua conta nesta ou noutra Repartição com acesso.</p>';
          R.iconizar(res); return;
        }
        res.innerHTML = `<div class="caixa-info aviso">${R.ic('clock')} <b>Ainda não sincronizado – tente dentro de alguns segundos.</b> Não chegou a este aparelho nenhum registo com este número e este código; pode ser um documento acabado de emitir noutro computador. Espere um instante, sincronize e verifique de novo; se continuar sem registo, confirme o que escreveu – o documento pode não ter sido emitido por este Serviço ou foi alterado.</div>`;
        fetch('/api/verificar-historico', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ numero: n, codigo: c, resultado: 'Sem registo (ainda não sincronizado ou documento alterado)', autentico: false }) }).catch(() => { });
        R.iconizar(res); return;
      }
      let valor = '';
      if (v && d.impressaoValores) {
        const liq = parseFloat(v.replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
        // o líquido é o último valor; o hash cobre todos – confere-se com o registo dos meses guardados, se houver acesso
        const r = (R.dados.remuneracoes || []).find(x => x.funcionarioId === d.funcionarioId && x.mes === d.mes);
        if (r) { const h = await sha([d.numero, d.verificacao, d.funcionarioId, d.mes, normValor(r.totalAbonos), normValor(r.totalDescontos), normValor(r.liquido)].join('|')); valor = h === d.impressaoValores && Math.abs(liq - r.liquido) < 0.01 ? '<p class="etiqueta verde">O valor líquido confere.</p>' : '<p class="etiqueta verm">O valor líquido NÃO confere com o emitido.</p>'; }
        else valor = '<p class="mudo">Para conferir o valor é preciso o acesso «Remunerações».</p>';
      }
      // 2.14.3 (110): o histórico fica com esta verificação
      fetch('/api/verificar-historico', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ numero: n, codigo: c, resultado: 'Documento autêntico', autentico: true }) }).catch(() => { });
      const ultima = d.actualizadoEm && d.actualizadoEm !== d.criadoEm ? `<div class="cartao" style="margin-top:10px"><h3>Última Alteração do Documento</h3>${R.dlDados([['Alterado em', R.fdh(d.actualizadoEm)], ['Por', R.esc(d.actualizadoPor || '—')], ['Versões guardadas', String((d.versoes || []).length)]])}</div>` : '';
      res.innerHTML = `<div class="caixa-info ok">${R.ic('badge-check')} <b>Documento autêntico.</b></div>${R.dlDados([['Documento', R.esc(d.titulo || '')], ['N.º', R.esc(d.numero)], ['Emitido em', R.fd(d.data) + (d.hora ? ' às ' + R.esc(d.hora) : '')], ['Funcionário', R.esc(d.funcionarioNome || '—')], ['Mês', R.esc(d.mes ? R.mesExtenso(d.mes) : '—')], ['Emitido por', R.esc(d.emitidoPor || '—')]])}${valor}${ultima}`;
      R.iconizar(res);
      mostrarHistorico();
    };
    // 2.14.3 (110): histórico das verificações já feitas neste computador
    const mostrarHistorico = async () => {
      const c = R.$('#vf-hist'); if (!c) return;
      try {
        const l = await R.api('/api/verificar-historico');
        c.innerHTML = `<h3>${R.ic('history', 'p')} Verificações Já Feitas neste Computador</h3>${(l || []).length ? `<div class="tabela-env"><table class="tab"><thead><tr><th>Quando</th><th>Quem</th><th>Documento</th><th>Resultado</th></tr></thead><tbody>${l.map(x => `<tr><td>${R.fdh(x.data)}</td><td>${R.esc(x.utilizador || '')}</td><td>${R.esc(x.numero || '')}</td><td>${x.autentico ? '<span class="etiqueta verde">autêntico</span>' : '<span class="etiqueta lar">' + R.esc(x.resultado || 'sem registo') + '</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Ainda não houve verificações neste computador.</div>'}`;
        R.iconizar(c);
      } catch (e) { }
    };
    R.$('#vf-ok').onclick = verificar;
    mostrarHistorico();
    const cam = R.$('#vf-cam');
    cam.onclick = async () => {
      const vid = R.$('#vf-vid');
      try {
        const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); vid.srcObject = st; vid.style.display = 'block'; await vid.play();
        const fim = Date.now() + 60000;
        let det = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
        const ciclo = async () => {
          if (!document.body.contains(vid) || Date.now() > fim) { st.getTracks().forEach(t => t.stop()); vid.style.display = 'none'; return; }
          try {
            if (det) { const cs = await det.detect(vid); if (cs.length) { st.getTracks().forEach(t => t.stop()); vid.style.display = 'none'; if (await aplicarQR(cs[0].rawValue)) return; } }
            else { const cv = R.$('#vf-cv'); cv.width = vid.videoWidth || 320; cv.height = vid.videoHeight || 240; cv.getContext('2d', { willReadFrequently: true }).drawImage(vid, 0, 0, cv.width, cv.height); const txt = await lerQRDeCanvas(cv); if (txt) { st.getTracks().forEach(t => t.stop()); vid.style.display = 'none'; if (await aplicarQR(txt)) return; } }
          } catch (e) { }
          requestAnimationFrame(ciclo);
        }; ciclo();
      } catch (e) { R.aviso('Não foi possível usar a câmara: ' + e.message, 'erro'); }
    };
    // 2.14.1 (pedido 77): ler o QR de uma fotografia ou de um PDF (procura em todas as páginas)
    const fic = R.$('#vf-fic');
    R.$('#vf-ficb').onclick = () => fic.click();
    fic.onchange = async () => {
      const f = fic.files[0]; fic.value = ''; if (!f) return;
      const res = R.$('#vf-res'); res.innerHTML = `<div class="caixa-info">${R.ic('loader', 'p roda')} A procurar o código QR em «${R.esc(f.name)}»…</div>`;
      try {
        await R.carregarJsQR();
        const ext = (f.name.split('.').pop() || '').toLowerCase();
        if (ext === 'pdf') {
          await R.carregarPdfJs();
          const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
          const cv = R.$('#vf-cv');
          for (let i = 1; i <= pdf.numPages; i++) {
            const pg = await pdf.getPage(i); const esc = pg.getViewport({ scale: 2 });
            cv.width = esc.width; cv.height = esc.height;
            await pg.render({ canvasContext: cv.getContext('2d', { willReadFrequently: true }), viewport: esc }).promise;
            const txt = await lerQRDeCanvas(cv);
            if (txt && await aplicarQR(txt)) return;
          }
          res.innerHTML = '<div class="caixa-info aviso">Nenhum código QR encontrado nas ' + pdf.numPages + ' página(s). Escreva o número e o código.</div>';
          return;
        }
        const img = new Image(); img.src = URL.createObjectURL(f); await img.decode();
        const cv = R.$('#vf-cv'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
        const txt = await lerQRDeCanvas(cv);
        if (!txt || !(await aplicarQR(txt))) res.innerHTML = '<div class="caixa-info aviso">Nenhum código QR legível na imagem. Escreva o número e o código.</div>';
      } catch (e) { res.innerHTML = `<div class="caixa-info perigo">${R.esc(e.message || e)}</div>`; }
    };
    if (q.get('n') && q.get('c')) verificar();
  });

  /* ---------------- Folhas por ano e mês (totais, sem nomes) ---------------- */
  R.desenharResumoFolhas = function (box, l) {
    if (!box) return;
    if (!l || !l.length) { box.innerHTML = `<h3>${R.ic('calendar-days')} Folhas por Ano e Mês</h3><p class="mudo">Ainda não há meses guardados. Ao aplicar uma folha (com o acesso «Remunerações»), cada mês fica guardado aqui e serve para emitir os recibos e as declarações.</p>`; R.iconizar(box); return; }
    const anos = R.uniq(l.map(x => x.mes.slice(0, 4))).sort().reverse();
    const st = R.estado.folhasAno = R.estado.folhasAno || anos[0];
    const ano = anos.includes(st) ? st : anos[0];
    const doAno = l.filter(x => x.mes.startsWith(ano));
    const anosFalta = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(m => !doAno.some(x => +x.mes.slice(5, 7) === m)).map(m => String(m).padStart(2, '0'));
    const meses = R.uniq(doAno.map(x => x.mes)).sort();
    const soma = (a, k) => a.reduce((s, x) => s + (+x[k] || 0), 0);
    const anoAnt = String(+ano - 1);
    const doAnt = l.filter(x => x.mes.startsWith(anoAnt));
    const doAntMes = m => doAnt.filter(x => x.mes.slice(5, 7) === m.slice(5, 7));
    const varPct = (a, b) => b ? R.pct(a - b, b) : '—';
    box.innerHTML = `<h3>${R.ic('calendar-days')} Folhas por Ano e Mês</h3><div class="accoes" style="justify-content:flex-start;margin-bottom:8px"><select id="fh-ano">${anos.map(a => `<option ${a === ano ? 'selected' : ''}>${a}</option>`).join('')}</select><button class="btn" id="fh-xls">${R.ic('download')} Excel do Ano</button></div>
      <p class="mudo" style="margin-top:0"><b>${l.length} meses guardados, de ${R.esc(R.mesExtenso(l[0].mes))} a ${R.esc(R.mesExtenso(l[l.length - 1].mes))}</b> · último mês: ${R.esc(R.mesExtenso(l[l.length - 1].mes))} (${R.num(l[l.length - 1].bruto, 0)} MT brutos). Total do ano <b>${ano}</b>: ${R.num(soma(doAno, 'bruto'), 2)} MT brutos · ${R.num(soma(doAno, 'liquido'), 2)} MT líquidos · pessoas pagas por mês: ${meses.map(m => soma(doAno.filter(x => x.mes === m), 'n')).join(', ')}. ${anosFalta.length ? `Meses sem folha guardada em ${ano}: <b>${anosFalta.join(', ')}</b>.` : 'Todos os 12 meses de ' + ano + ' estão guardados.'}</p>
      ${R.uniq(l.map(x => x.organico).filter(Boolean)).length > 1 ? `<p class="mudo" style="margin-top:0">Totais por orgânico: ${R.uniq(l.map(x => x.organico).filter(Boolean)).sort().map(o => { const g = l.filter(x => x.organico === o); return `${R.esc(o)}: ${R.num(soma(g, 'bruto'), 0)} MT brutos em ${g.length} meses`; }).join(' · ')}.</p>` : ''}
      <div class="tabela-env"><table class="tab"><thead><tr><th>Mês</th><th class="num">Orgânicos</th><th class="num">Pessoas pagas</th><th class="num">Bruto (MT)</th><th class="num">Descontos</th><th class="num">Bancários</th><th class="num">Líquido</th><th class="num">Bruto em ${anoAnt}</th><th class="num">Variação do bruto</th></tr></thead><tbody>
      ${meses.map(m => { const g = doAno.filter(x => x.mes === m), ga = doAntMes(m); return `<tr><td><details><summary>${R.esc(R.mesExtenso(m))}</summary>${g.map(x => `<div class="mudo" style="font-size:12px">${R.esc(x.organico)} – ${R.esc(x.unidade)}: ${x.n} pessoas, ${R.num(Math.round(x.bruto))} MT bruto</div>`).join('')}</details></td><td class="num">${g.length}</td><td class="num">${soma(g, 'n')}</td><td class="num">${R.num(soma(g, 'bruto'), 2)}</td><td class="num">${R.num(soma(g, 'descontos'), 2)}</td><td class="num">${R.num(soma(g, 'bancarios'), 2)}</td><td class="num">${R.num(soma(g, 'liquido'), 2)}</td><td class="num">${ga.length ? R.num(soma(ga, 'bruto'), 2) : '—'}</td><td class="num">${ga.length ? varPct(soma(g, 'bruto'), soma(ga, 'bruto')) : '—'}</td></tr>`; }).join('')}
      <tr class="total"><td>Total de ${ano}${doAnt.length ? ' (com ' + anoAnt + ' ao lado)' : ''}</td><td class="num">${R.uniq(doAno.map(x => x.organico)).length}</td><td class="num">${soma(doAno, 'n')}</td><td class="num">${R.num(soma(doAno, 'bruto'), 2)}</td><td class="num">${R.num(soma(doAno, 'descontos'), 2)}</td><td class="num">${R.num(soma(doAno, 'bancarios'), 2)}</td><td class="num">${R.num(soma(doAno, 'liquido'), 2)}</td><td class="num">${doAnt.length ? R.num(soma(doAnt, 'bruto'), 2) : '—'}</td><td class="num">${doAnt.length ? varPct(soma(doAno, 'bruto'), soma(doAnt, 'bruto')) : '—'}</td></tr></tbody></table></div>
      <p class="mudo">A coluna «Pessoas pagas» soma as contagens de cada orgânico no mês; ao longo do ano conta cada mês uma vez por pessoa que nessa mês recebeu.</p>`;
    R.iconizar(box);
    box.querySelector('#fh-ano').onchange = e => { R.estado.folhasAno = e.target.value; R.desenharResumoFolhas(box, l); };
    box.querySelector('#fh-xls').onclick = () => {
      const linhas = [['Mês', 'Orgânicos', 'Pessoas pagas', 'Bruto (MT)', 'Descontos (MT)', 'Bancários (MT)', 'Líquido (MT)', 'Bruto em ' + anoAnt + ' (MT)', 'Variação do bruto']].concat(meses.map(m => { const g = doAno.filter(x => x.mes === m), ga = doAntMes(m); return [m, g.length, soma(g, 'n'), Math.round(soma(g, 'bruto') * 100) / 100, Math.round(soma(g, 'descontos') * 100) / 100, Math.round(soma(g, 'bancarios') * 100) / 100, Math.round(soma(g, 'liquido') * 100) / 100, ga.length ? Math.round(soma(ga, 'bruto') * 100) / 100 : '', ga.length ? Math.round(100 * (soma(g, 'bruto') - soma(ga, 'bruto')) / soma(ga, 'bruto') * 100) / 100 + '%' : '']; }), [['Total', R.uniq(doAno.map(x => x.organico)).length, soma(doAno, 'n'), Math.round(soma(doAno, 'bruto') * 100) / 100, Math.round(soma(doAno, 'descontos') * 100) / 100, Math.round(soma(doAno, 'bancarios') * 100) / 100, Math.round(soma(doAno, 'liquido') * 100) / 100, doAnt.length ? Math.round(soma(doAnt, 'bruto') * 100) / 100 : '', doAnt.length ? Math.round(100 * (soma(doAno, 'bruto') - soma(doAnt, 'bruto')) / soma(doAnt, 'bruto') * 100) / 100 + '%' : '']]);
      R.exportarExcel('Folhas de salarios ' + ano, [{ nome: 'Por Mês e Orgânico', linhas }], { titulo: 'Folhas de salários ' + ano + ' – totais por mês, com comparação com ' + anoAnt });
    };
  };
})();

/* 2.14 – H1: pré-visualização do Excel antes de guardar (a mesma opção «pré-visualizar» dos documentos Word) */
(function () {
  const exp0 = R.exportarExcel;
  if (!exp0 || exp0._comPrevia) return;
  R.exportarExcel = async function (nome, folhas, op = {}) {
    const cfg = R.docsCfg ? R.docsCfg() : {};
    if (op.semPrevia || cfg.previa === false || !(folhas || []).length) return exp0.apply(this, arguments);
    const args = arguments;
    const fmt = v => v == null ? '' : typeof v === 'number' ? R.num(v, Number.isInteger(v) ? 0 : 2) : v instanceof Date ? R.iso(v) : (typeof v === 'object' && v.formula) ? '=' + v.formula : String(v);
    const tabela = f => { const L = f.linhas || []; const max = 200; return `<p class="mudo" style="margin:4px 0">${R.esc(f.titulo || op.titulo || nome)} · ${Math.max(0, L.length - 1)} linhas${L.length > max ? ' (mostram-se as primeiras ' + (max - 1) + ')' : ''}</p><div class="tabela-env" style="max-height:52vh"><table class="tab"><thead><tr>${(L[0] || []).map(c => `<th>${R.esc(fmt(c))}</th>`).join('')}</tr></thead><tbody>${L.slice(1, max).map(l => `<tr>${l.map(c => `<td class="${typeof c === 'number' ? 'num' : ''}">${R.esc(fmt(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; };
    const ok = await R.modal({ titulo: 'Pré-visualizar o Excel – ' + nome, largura: 'enorme', corpo: `${folhas.length > 1 ? `<div class="separadores" id="px-sep">${folhas.map((f, i) => `<a data-f="${i}" class="${i ? '' : 'activo'}">${R.esc(f.nome || 'Folha ' + (i + 1))}</a>`).join('')}</div>` : ''}<div id="px-t">${tabela(folhas[0])}</div><p class="mudo">O ficheiro leva o cabeçalho da instituição, o emblema, os filtros e a formatação. Autor e «Guardado por»: ${R.esc(R.autorDocs ? R.autorDocs() : 'Alberto Adélia Manhice')}.</p>`,
      aoAbrir: m => m.querySelectorAll('[data-f]').forEach(a => a.onclick = () => { m.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('activo', x === a)); m.querySelector('#px-t').innerHTML = tabela(folhas[+a.dataset.f]); }),
      botoes: [{ l: 'Cancelar', v: false }, { l: 'Guardar o Excel', cls: 'prim', v: true }] });
    if (ok !== true) return;
    return exp0.apply(this, args);
  };
  R.exportarExcel._comPrevia = true;
})();

/* ================================================================================
   2.14.3 (36 e 38) – página «Emitir Documentos de Remuneração»: escolhem-se VÁRIOS
   funcionários de uma vez e um período, e o modelo. Modelos com QR e número
   (registarEmissao): recibo, extracto, declaração por período, rendimento mensal.
   Modelos que reusam o gerador por funcionário (um ficheiro por pessoa): declaração
   de rendimento, crédito bancário, detalhes, evolução, contagem de tempo e TSU.
   Tudo no Livro de Documentos e na Auditoria. Autor: Alberto Adélia Manhice */
(function () {

  const MODELOS = [
    ['recibo', 'Recibo de Pagamento de Salário (um mês, QR e número)'],
    ['extracto', 'Extracto da Folha do Mês (abonos e descontos linha a linha, QR e número)'],
    ['periodo', 'Declaração de Abonos e Descontos por Período (vários meses, QR e número)'],
    ['rendimento', 'Declaração de Rendimento Mensal (um mês, QR e número)'],
    ['rend', 'Declaração de Rendimento (média dos últimos três meses)'],
    ['cred', 'Declaração para Efeitos de Crédito Bancário'],
    ['det', 'Detalhes de Abonos e Descontos, mês a mês'],
    ['evo', 'Evolução Salarial (todo o período guardado)'],
    ['tempo', 'Comprovativo de Contagem de Tempo (QR e número)'],
    ['enq', 'Comunicação de Enquadramento Provisório na TSU (QR e número)'],
  ];
  const DE_UM_MES = ['recibo', 'extracto', 'rendimento'];
  const POR_FUNCIONARIO = ['rend', 'cred', 'det', 'evo', 'tempo', 'enq'];

  const orgTexto = r => r && r.unidadeFolha ? r.unidadeFolha : (r && r.organico ? r.organico : '');

  /* Declaração de Abonos e Descontos por Período: tabela mês a mês com totais (36) */
  R.htmlDeclPeriodo = (f, rs, e, de, ate) => {
    const soma = k => rs.reduce((s, r) => s + (+r[k] || 0), 0);
    const br = soma('totalAbonos'), ds = soma('totalDescontos'), bn = soma('descontosBancarios'), lq = soma('liquido');
    return `<div class="doc">${R.cabecalhoDoc('DECLARAÇÃO DE ABONOS E DESCONTOS POR PERÍODO')}
      <p style="text-align:justify;margin-top:16px">Para os devidos efeitos, declara-se que ${R.sr(f)} <b>${R.esc(f.nome)}</b>, portador${f.sexo === 'F' ? 'a' : ''} do NUIT ${R.esc(f.nuit || '__________')}${f.carreira ? ', ' + R.esc(f.carreira) : ''}, recebeu os seguintes abonos e descontos nas folhas de salários ${rs.length === 1 ? 'do mês de ' + R.esc(R.mesExtenso(rs[0].mes)) : 'dos meses de ' + R.esc(R.mesExtenso(rs[0].mes)) + ' a ' + R.esc(R.mesExtenso(rs[rs.length - 1].mes))}:</p>
      <table class="tab"><thead><tr><th>Mês</th><th>Orgânico</th><th class="num">Bruto (MT)</th><th class="num">Descontos (MT)</th><th class="num">Bancários (MT)</th><th class="num">Líquido (MT)</th></tr></thead><tbody>
      ${rs.map(r => `<tr><td>${R.esc(R.mesExtenso(r.mes))}</td><td>${R.esc(orgTexto(r) || '—')}</td><td class="num">${R.num(r.totalAbonos, 2)}</td><td class="num">${R.num(r.totalDescontos, 2)}</td><td class="num">${R.num(r.descontosBancarios || 0, 2)}</td><td class="num">${R.num(r.liquido, 2)}</td></tr>`).join('')}
      <tr class="total"><td colspan="2"><b>Totais do período (${rs.length} mês(es))</b></td><td class="num"><b>${R.num(br, 2)}</b></td><td class="num"><b>${R.num(ds, 2)}</b></td><td class="num"><b>${R.num(bn, 2)}</b></td><td class="num"><b>${R.num(lq, 2)}</b></td></tr></tbody></table>
      <p style="text-align:justify">Por ser verdade e ter sido solicitada, passa-se a presente declaração, que vai assinada e autenticada com o carimbo a óleo em uso neste Serviço.</p>${R.blocoVerificacao(e)}</div>`;
  };

  /* 2.14.3 (73b): conferência campo a campo do Comprovativo de Contagem de Tempo com o modelo.
     Cada linha: campo do modelo → de onde vem → valor gerado para a ficha. Serve de prova
     automática (o ensaio no navegador confere que nenhum campo sai vazio) e de tabela de
     conferência para o relatório. */
  R.conferenciaComprovativo = f => {
    const c = R.contagemTempo(f) || { inicio: '', fim: '', descontoAMD: null, efectivo: null };
    const amd = x => x ? `${x.a || 0} anos, ${x.m || 0} meses e ${x.d || 0} dias` : '—';
    const nInj = (R.dados.ausencias || []).filter(x => x.funcionarioId === f.id && /injustificad/i.test(x.tipo || '')).length;
    const nLic = (R.dados.ausencias || []).filter(x => x.funcionarioId === f.id && /licen[çc]a sem vencimento|licen[çc]a ilimitada/i.test(x.tipo || '')).length;
    const idApos = f.dataNasc ? (+String(f.dataNasc).slice(0, 4) + (+(R.cfg.idadeAposentacao) || 65)) : '';
    return [
      ['Cabeçalho do Serviço', 'fixo (85)', R.cabecalhoDoc ? R.cabecalhoDoc('').includes('República de Moçambique') ? 'República de Moçambique · Província de Tete · SDEJT' : '' : '', 'texto do cabeçalho'],
      ['Data de emissão', 'relógio do computador', R.extenso(R.hoje()), 'data por extenso'],
      ['Orgânico de vinculação', 'ficha › folhaSalario (unidade da última folha)', (f.folhaSalario && (f.folhaSalario.unidadeFolha || f.folhaSalario.organico)) || '—', 'texto'],
      ['Início da contagem', 'ficha › dataIngresso (e movimentos)', c.inicio ? R.fd(c.inicio) : '—', 'data dd/mm/aaaa'],
      ['Fim da contagem', 'relógio (último dia do mês)', c.fim ? R.fd(c.fim) : '—', 'data dd/mm/aaaa'],
      ['NUIT', 'ficha › nuit', f.nuit || '—', '9 dígitos'],
      ['Nome', 'ficha › nome', f.nome || '—', 'nome completo'],
      ['Data de nascimento', 'ficha › dataNasc', R.fd(f.dataNasc) || '—', 'data dd/mm/aaaa'],
      ['Classe / Categoria', 'ficha › classe (ou nível da TSU)', f.classe ? 'Classe ' + f.classe : (f.nivelTSU ? 'Nível ' + f.nivelTSU + ' da TSU' : '—'), 'texto'],
      ['Escalão', 'ficha › escalao / escalaoTSU', f.escalao || f.escalaoTSU || '—', 'letra'],
      ['Carreira', 'ficha › carreira', f.carreira || '—', 'texto'],
      ['Tempo de desconto por licenças', 'Assiduidade › licenças sem vencimento/ilimitadas', c.descontoAMD ? amd(nLic ? c.descontoAMD : { a: 0, m: 0, d: 0 }) : '—', 'anos, meses e dias + número (' + nLic + ')'],
      ['Tempo de desconto por faltas', 'Assiduidade › faltas injustificadas', c.descontoAMD ? amd(!nLic ? c.descontoAMD : { a: 0, m: 0, d: 0 }) : '—', 'anos, meses e dias + número (' + nInj + ')'],
      ['Tempo de serviço efectivo', 'cálculo entre o início e o fim, menos os descontos', c.efectivo ? amd(c.efectivo) : '—', 'anos, meses e dias'],
      ['Tempo para efeitos de aposentação', 'o mesmo tempo efectivo', c.efectivo ? amd(c.efectivo) : '—', 'anos, meses e dias'],
      ['Ano previsto para a aposentação por idade', 'dataNasc + idade limite (EGFAE, configurável)', idApos || '—', 'aaaa'],
      ['Número e código de verificação', 'Livro de Documentos (registarEmissao)', 'n.º + código + QR', 'bloco de verificação'],
    ].map(l => ({ modelo: l[0], fonte: l[1], gerado: l[2], formato: l[3] }));
  };

  R.rota('/emitir', function (el) {
    if (!R.pode('remuneracoes')) { el.innerHTML = '<div class="caixa-info aviso">Área reservada: emitir documentos de remuneração precisa do acesso «Remunerações».</div>'; return; }
    const escolhidos = [];
    const anos = R.uniq((R.dados.remuneracoes || []).map(r => r.mes.slice(0, 4))).sort().reverse();
    const mesesDe = a => R.uniq((R.dados.remuneracoes || []).filter(r => r.mes.startsWith(a)).map(r => r.mes)).sort();
    el.innerHTML = R.cabPagina('Emitir Documentos de Remuneração', 'Escolha vários funcionários de uma vez, o período e o modelo; o documento sai em Word com pré-visualização, e os modelos com código QR levam número de série e verificação. Tudo fica no Livro de Documentos e na Auditoria.',
      `<button class="btn prim" id="ed-ver">${R.ic('eye')} Pré-visualizar</button><button class="btn prim" id="ed-ir">${R.ic('file-down')} Emitir em Word</button>`) +
      `<div class="grelha g2" style="margin-top:14px">
        <div class="cartao"><h3>1 · Funcionários (${escolhidos.length} escolhidos)</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><input id="ed-q" type="search" placeholder="Escreva o nome, NUIT ou n.º para acrescentar…" style="flex:1;min-width:200px">
          ${R.seletorSituacao ? R.seletorSituacao('ed-sit') : ''}</div>
          <div id="ed-res" style="max-height:200px;overflow:auto;margin-top:8px"></div>
          <div id="ed-chips" style="margin-top:8px"></div>
          <p class="mudo" style="margin-bottom:0">Pode escolher quantos funcionários quiser; os recibos saem todos num único documento Word.</p></div>
        <div class="cartao"><h3>2 · Período e Modelo</h3>
          <div class="form"><div class="campo w3"><label>Ano da folha</label><select id="ed-ano">${anos.map(a => `<option>${a}</option>`).join('') || '<option value="">—</option>'}</select></div>
          <div class="campo w3"><label>Mês (para os modelos de um mês)</label><select id="ed-mes"></select></div>
          <div class="campo w3"><label>Período: mês inicial</label><select id="ed-de"><option value="">—</option></select></div>
          <div class="campo w3"><label>Período: mês final</label><select id="ed-ate"><option value="">—</option></select></div>
          <div class="campo w6"><label>Modelo do documento</label><select id="ed-tipo">${MODELOS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div></div>
          <p class="mudo" id="ed-nota" style="margin-bottom:0"></p></div></div>`;
    const chips = () => {
      R.$('#ed-chips').innerHTML = escolhidos.map(id => { const f = R.porId('funcionarios', id); return f ? `<span class="etiqueta azul" style="margin:0 6px 6px 0">${R.esc(f.nome)} <a href="#" data-x="${id}" title="Retirar">✕</a></span>` : ''; }).join('') || '<span class="mudo">Nenhum funcionário escolhido ainda.</span>';
      R.$$('#ed-chips [data-x]').forEach(a => a.onclick = e => { e.preventDefault(); const k = escolhidos.indexOf(a.dataset.x); if (k >= 0) escolhidos.splice(k, 1); chips(); });
      R.$('#ed-res').querySelectorAll('[data-add]').forEach(b => b.onclick = () => { if (!escolhidos.includes(b.dataset.add)) escolhidos.push(b.dataset.add); chips(); R.$('#ed-q').value = ''; resultados(); });
    };
    const cont = () => { const h = R.$('#ed-falha'); }; // (reservado para uso futuro)
    const resultados = () => {
      const t0 = R.semAcento(R.$('#ed-q').value).trim(), t = t0.replace(/\s+/g, '');
      const sit = (R.$('#ed-sit') || {}).value || 'activos'; // 2.18.0: também transferidos, falecidos, aposentados ou todos
      const base = R.dados.funcionarios.filter(f => R.passaSituacao ? R.passaSituacao(f, sit) : R.activo(f));
      const l = base.filter(f => !t0 || R.semAcento([f.nome, f.nuit, f.nProcesso, f.cracha].join(' ')).toLowerCase().includes(t0.toLowerCase())).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt')).slice(0, 40);
      R.$('#ed-res').innerHTML = `<table class="tab"><tbody>${l.map(f => `<tr data-id="${f.id}"><td><b>${R.esc(f.nome)}</b><br><small class="mudo">NUIT ${R.esc(f.nuit || '—')} · ${R.esc(f.carreira || '')}${R.activo(f) ? '' : ' · ' + R.esc((R.estadoEfectivo(f) || {}).sit || '')}</small></td><td style="width:90px"><button class="btn peq" data-add="${f.id}">＋ Acrescentar</button></td></tr>`).join('')}</tbody></table>`;
      R.$('#ed-res').querySelectorAll('[data-add]').forEach(b => b.onclick = () => { if (!escolhidos.includes(b.dataset.add)) escolhidos.push(b.dataset.add); chips(); R.$('#ed-q').value = ''; resultados(); });
    };
    const refrescaMes = () => {
      const a = R.$('#ed-ano').value, ms = mesesDe(a);
      const opt = ms.map(m => `<option value="${m}">${R.esc(R.mesExtenso(m))}</option>`).join('');
      R.$('#ed-mes').innerHTML = opt;
      R.$('#ed-de').innerHTML = '<option value="">—</option>' + R.uniq((R.dados.remuneracoes || []).map(r => r.mes)).sort().map(m => `<option value="${m}">${R.esc(R.mesExtenso(m))}</option>`).join('');
      R.$('#ed-ate').innerHTML = R.$('#ed-de').innerHTML;
    };
    const nota = () => {
      const t = R.$('#ed-tipo').value;
      // 2.18.0: só aparecem os campos de período que o modelo usa (um mês OU um intervalo)
      const umM = DE_UM_MES.includes(t), intervalo = ['periodo', 'det', 'evo'].includes(t);
      [['#ed-mes', umM], ['#ed-de', intervalo], ['#ed-ate', intervalo]].forEach(([q, v]) => { const c = R.$(q) && R.$(q).closest('.campo'); if (c) c.style.display = v ? '' : 'none'; });
      R.$('#ed-nota').textContent = DE_UM_MES.includes(t) ? 'Sai um documento com uma página por funcionário (QR e número em cada uma).' : POR_FUNCIONARIO.includes(t) ? 'Este modelo sai num ficheiro Word por funcionário (um a um, com QR e número).' : 'Sai um documento com uma página por funcionário.';
    };
    const dadosDe = f => (R.dados.remuneracoes || []).filter(r => r.funcionarioId === f.id).sort((a, b) => String(a.mes).localeCompare(String(b.mes)));
    const empregados = () => escolhidos.map(id => R.porId('funcionarios', id)).filter(Boolean);
    const avisoEmp = () => { if (!escolhidos.length) { R.aviso('Escolha pelo menos um funcionário.', 'erro'); return true; } return false; };
    const periodo = () => { const de = R.$('#ed-de').value, ate = R.$('#ed-ate').value; return rs => rs.filter(x => (!de || x.mes >= de) && (!ate || x.mes <= ate)); };

    const umMes = () => ({ mes: R.$('#ed-mes').value });
    /* constrói as páginas de um modelo de página única; devolve o html do primeiro para a pré-visualização */
    const construir = async (tipo) => {
      const fns = empregados(); const partes = []; let pri = '';
      if (tipo === 'recibo') {
        const { mes } = umMes(); if (!mes) return { erro: 'Escolha o ano e o mês da folha.' };
        const lista = [];
        for (const f of fns) { const r = dadosDe(f).find(x => x.mes === mes); if (r) lista.push({ f, r }); }
        if (!lista.length) return { erro: 'Nenhum dos funcionários escolhidos tem folha guardada em ' + R.mesExtenso(mes) + '.' };
        return { viaRecibos: lista };
      }
      if (tipo === 'extracto' || tipo === 'rendimento') {
        const { mes } = umMes(); if (!mes) return { erro: 'Escolha o ano e o mês da folha.' };
        const tit = tipo === 'extracto' ? 'Extracto da Folha do Mês' : 'Declaração de Rendimento Mensal';
        for (const f of fns) {
          const r = dadosDe(f).find(x => x.mes === mes); if (!r) continue;
          const e = await R.registarEmissao({ tipo, titulo: tit, f, mes: r.mes, valores: [r.totalAbonos, r.totalDescontos, r.liquido] });
          const html = tipo === 'extracto'
            ? `<div class="doc">${R.cabecalhoDoc('EXTRACTO DA FOLHA DO MÊS')}<p style="text-align:justify;margin-top:16px">Extracto da folha de salários de <b>${R.esc(R.mesExtenso(r.mes))}</b> de ${R.sr(f)} <b>${R.esc(f.nome)}</b>, NUIT ${R.esc(f.nuit || '__________')}, afect${f.sexo === 'F' ? 'a' : 'o'} à unidade orgânica ${R.esc(orgTexto(r) || '—')}.</p>${R.htmlDetalheRecibo(r)}${R.blocoVerificacao(e)}</div>`
            : R.htmlDeclRendimento(f, r, e);
          if (!pri) pri = html;
          partes.push(html + '<div class="quebra"></div>');
          R.registarAuditoria && R.registarAuditoria('emitir', 'Remunerações (reservado): ' + tit + ' de ' + f.nome + ' (' + r.mes + ')');
        }
        return { pri, partes, nome: tit };
      }
      if (tipo === 'periodo') {
        const sel = periodo(); let n = 0;
        for (const f of fns) {
          const rs = sel(dadosDe(f)); if (!rs.length) continue; n++;
          const e = await R.registarEmissao({ tipo: 'periodo', titulo: 'Declaração de Abonos e Descontos por Período', f, mes: rs[rs.length - 1].mes, valores: [rs.reduce((s, r) => s + (+r.totalAbonos || 0), 0), rs.reduce((s, r) => s + (+r.totalDescontos || 0), 0), rs.reduce((s, r) => s + (+r.liquido || 0), 0)] });
          const html = R.htmlDeclPeriodo(f, rs, e);
          if (!pri) pri = html;
          partes.push(html + '<div class="quebra"></div>');
          R.registarAuditoria && R.registarAuditoria('emitir', 'Remunerações (reservado): Declaração por Período de ' + f.nome + ' (' + rs[0].mes + ' a ' + rs[rs.length - 1].mes + ')');
        }
        if (!n) return { erro: 'Nenhum mês guardado no período escolhido.' };
        return { pri, partes, nome: 'Declaração de Abonos e Descontos por Período' };
      }
      return null; // os modelos por funcionário seguem o caminho antigo, um a um
    };

    R.$('#ed-q').oninput = resultados; if (R.$('#ed-sit')) R.$('#ed-sit').onchange = resultados;
    R.$('#ed-ano').onchange = refrescaMes;
    R.$('#ed-tipo').onchange = nota;
    R.$('#ed-ver').onclick = async () => {
      if (avisoEmp()) return;
      const t = R.$('#ed-tipo').value;
      const f = empregados()[0], lf = dadosDe(f);
      if (t === 'tempo') return R.modal({ titulo: 'Pré-visualização', largura: 'enorme', corpo: `<div style="max-height:66vh;overflow:auto">${R.htmlComprovativoTempo(f, { numero: 'PRÉVIA', codigo: '—', qr: '' })}</div>`, botoes: [{ l: 'Fechar', v: null }] });
      if (t === 'enq') return R.modal({ titulo: 'Pré-visualização', largura: 'enorme', corpo: `<div style="max-height:66vh;overflow:auto">${R.htmlEnquadramentoTSU(f, { numero: 'PRÉVIA', codigo: '—', qr: '' }, { nivel: f.nivelTSU || '', escalao: f.escalaoTSU || '' })}</div>`, botoes: [{ l: 'Fechar', v: null }] });
      if (POR_FUNCIONARIO.includes(t)) return R.aviso('Este modelo sai por funcionário: use «Emitir em Word» para gerar os ficheiros.', 'aviso');
      const r = await construir(t); if (!r) return;
      if (r.erro) return R.aviso(r.erro, 'erro');
      if (r.viaRecibos) return R.aviso('Os recibos saiem directamente em Word (página por página, com QR). Use «Emitir em Word».', 'aviso');
      R.modal({ titulo: 'Pré-visualização – ' + r.nome + ' (primeiro funcionário)', largura: 'enorme', corpo: `<div style="max-height:66vh;overflow:auto">${r.pri}</div>`, botoes: [{ l: 'Fechar', v: null }] });
    };
    R.$('#ed-ir').onclick = async () => {
      if (avisoEmp()) return;
      const t = R.$('#ed-tipo').value;
      if (t === 'recibo') {
        const r = await construir(t); if (!r) return;
        if (r.erro) return R.aviso(r.erro, 'erro');
        return R.emitirRecibos(r.viaRecibos);
      }
      if (POR_FUNCIONARIO.includes(t)) {
        const fns = empregados(); let falhas = 0;
        R.aviso('A gerar ' + fns.length + ' ficheiro(s), um por funcionário…', 'ok');
        for (const f of fns) { try { if (t === 'tempo' || t === 'enq') await R.emitirDocRem(t, f, dadosDe(f)); else { const sel = periodo()(dadosDe(f)); await R.docRemuneracao(t, f, sel.length ? sel : dadosDe(f), { semPerguntar: true }); } } catch (e) { falhas++; } }
        if (falhas) R.aviso(falhas + ' documento(s) não sairam.', 'aviso');
        return;
      }
      const r = await construir(t); if (!r) return;
      if (r.erro) return R.aviso(r.erro, 'erro');
      await R.baixarWord(r.nome + ' (' + empregados().length + ' funcionários)', r.partes.join(''), r.nome, { assunto: r.nome, palavras: 'remunerações; folha de salários; ' + r.nome.toLowerCase(), categoria: 'Remunerações (reservado)', comentarios: 'Emitido pelo SGRH-Marávia a partir das folhas de salários guardadas; documento com código QR de verificação.', descricao: r.nome + ' – ' + empregados().length + ' funcionário(s)' });
      R.aviso('Documento emitido (' + empregados().length + ' página(s), uma por funcionário).', 'ok');
    };
    refrescaMes(); nota(); resultados(); chips();
  });
})();

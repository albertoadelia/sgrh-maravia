/* SGRH-Marávia – Documentos e modelos (gerados a partir da ficha do funcionário) */
'use strict';

R.MODELOS = [
  {
    id: 'certidaotempo', t: 'Certidão de Contagem de Tempo de Serviço', ic: '⏳', campos: [{ k: 'finalidade', l: 'Finalidade', def: 'efeitos de aposentação', w: 3 }, { k: 'ate', l: 'Contar até', t: 'date', deF: () => R.hoje(), w: 1 }, { k: 'requerimento', l: 'Requerimento de (data)', t: 'date', w: 2 }],
    html: (f, x, i) => { const c = R.contagemTempo(f, x.ate) || { total: { a: 0, m: 0, d: 0 }, efectivo: { a: 0, m: 0, d: 0 }, descontoAMD: { a: 0, m: 0, d: 0 }, totalDias: 0, efectivoDias: 0, desconto: 0, semVistoDias: 0, semVisto: { a: 0, m: 0, d: 0 }, percurso: [], inicio: '' };
      return `${R.cabecalhoDoc('CERTIDÃO DE CONTAGEM DE TEMPO DE SERVIÇO')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p>${R.esc(i.cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')} do ${R.esc(i.servico ? R.tituloPag(i.servico.toLowerCase()) : 'Serviço Distrital de Educação, Juventude e Tecnologia de Marávia')}, certifica, ${x.requerimento ? 'em cumprimento do despacho exarado no requerimento de ' + R.fd(x.requerimento) + ', ' : ''}que, revistos os documentos do processo individual, ${R.sr(f)} <b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, NUIT ${R.esc(f.nuit || '__________')}, em exercício na ${R.esc(R.local(f) || '__________')}, conta o seguinte tempo de serviço prestado ao Estado:</p>
     <table><thead><tr><th>Forma de provimento</th><th>De</th><th>Até</th><th class="num">Anos</th><th class="num">Meses</th><th class="num">Dias</th></tr></thead><tbody>${c.percurso.map(p => `<tr><td>${R.esc(p.t)}</td><td>${R.fd(p.d)}</td><td>${R.fd(p.ate)}</td>${R.amdCelulas(p.amd)}</tr>`).join('')}
      <tr class="total"><td colspan="3">Tempo total (de ${R.fd(c.inicio)} a ${R.fd(x.ate || R.hoje())})</td>${R.amdCelulas(c.total)}</tr>
      <tr><td colspan="3">A descontar (faltas injustificadas, licenças sem vencimento e outras)</td>${c.desconto ? R.amdCelulas(c.descontoAMD) : '<td class="num">–</td><td class="num">–</td><td class="num">–</td>'}</tr>
      <tr class="total"><td colspan="3"><b>Tempo de serviço efectivo</b></td>${R.amdCelulas(c.efectivo).replace(/<td class="num">(\d+)<\/td>/g, '<td class="num"><b>$1</b></td>')}</tr></tbody></table>
     <p>Conta, assim, <b>${R.amdTexto(c.efectivo)}</b> de serviço efectivo prestado ao Estado.</p>
     ${c.semVistoDias ? `<p>Observação: do tempo acima, ${R.amdTexto(c.semVisto)} correspondem a contrato sem visto do Tribunal Administrativo, cuja contagem depende de confirmação nos termos da legislação aplicável.</p>` : ''}
     <p>Por ser verdade e me ter sido pedida, passa-se a presente certidão, que vai assinada e autenticada com o carimbo a óleo em uso neste Serviço, destinada a ${R.esc(x.finalidade || '__________')}.</p>
     <p style="text-align:center;margin-top:24px">${R.esc(i.local || 'Marávia')}, ${R.extenso(x.data)}</p>
     <p style="text-align:center;margin-top:28px">${R.esc(i.cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}</p><p style="text-align:center;margin-top:40px">_________________________________</p><p style="text-align:center;margin:0">${R.nomeAss(i, 'chefeRH')}</p>
     <p class="peq" style="margin-top:14px">Contagem feita pelo SGRH-Marávia a partir das datas da ficha (ingresso, contrato, nomeações) e da Assiduidade. Confira com os documentos originais antes de assinar.</p></div>`; }
  },
  {
    id: 'declaracao', t: 'Declaração de Serviço / Efectividade', ic: '📄', campos: [{ k: 'finalidade', l: 'Finalidade', def: 'efeitos bancários', w: 4 }],
    html: (f, x, i) => `${R.cabecalhoDoc('DECLARAÇÃO')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p style="text-align:justify;text-indent:0">Para os devidos efeitos, declara-se que <b>${R.esc(f.nome)}</b>, ${f.sexo === 'F' ? 'filha' : 'filho'} de ${R.esc(f.nomePai || '________________')} e de ${R.esc(f.nomeMae || '________________')}, natural de ${R.esc(f.naturalidade || '________')}, portador${f.sexo === 'F' ? 'a' : ''} do Bilhete de Identidade n.º ${R.esc(f.bi || '________________')}, NUIT ${R.esc(f.nuit || '________')}, é funcionári${f.sexo === 'F' ? 'a' : 'o'} do Estado${f.tipoProvimento ? ' (' + R.esc(f.tipoProvimento) + ')' : ''}, na carreira de <b>${R.esc(f.carreira || '')}</b>${R.nivelEsc(f) ? ', nível salarial ' + f.nivelTSU + ', escalão ' + f.escalaoTSU : ''}, em exercício de funções de ${R.esc((f.funcao || 'funcionário').toLowerCase())} ${R.local(f) ? 'na ' + R.esc(R.local(f)) : ''}, afect${f.sexo === 'F' ? 'a' : 'o'} a este Serviço Distrital, desde ${R.extenso(f.dataIngresso || f.vta) || '____________'}.</p>
     <p style="text-align:justify;text-indent:0">Por ser verdade e ter sido solicitada, passa-se a presente declaração, que vai assinada e autenticada com o carimbo a óleo em uso neste Serviço, destinada a ${R.esc(x.finalidade || '')}.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, ${R.extenso(x.data)}</p>
     <div class="assin" style="text-align:center;margin-top:40px">${R.esc(i.cargoDirector || 'O Director do Serviço Distrital')}<br><br>_________________________________<br>${R.nomeAss(i, 'director')}</div></div>`
  },
  {
    id: 'comissao', t: 'Despacho de Nomeação em Comissão de Serviço', ic: '🏛️', campos: [{ k: 'funcaoNova', l: 'Função de direcção/chefia', req: true, w: 3 }, { k: 'destino', l: 'Unidade orgânica / escola', w: 3 }, { k: 'entidade', l: 'Entidade que assina', def: 'O Administrador do Distrito', w: 3 }, { k: 'nomeEntidade', l: 'Nome da entidade', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('DESPACHO')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p style="text-align:justify;text-indent:0"><b>${R.esc(f.nome)}</b>, ${R.esc(f.carreira || '')}${R.nivelEsc(f) ? ', nível ' + R.nivelEsc(f) : ''}, é nomead${f.sexo === 'F' ? 'a' : 'o'}, nos termos do artigo 23 do Regulamento do Subsistema de Carreiras e Remuneração, aprovado pelo Decreto n.º 36/2025, de 28 de Outubro, e do Estatuto Geral dos Funcionários e Agentes do Estado, aprovado pela Lei n.º 4/2022, de 11 de Fevereiro, para exercer, em comissão de serviço, a função de <b>${R.esc(x.funcaoNova || '')}</b>${x.destino ? ' na ' + R.esc(x.destino) : ''}.</p>
     <p style="text-indent:0">Este despacho produz efeitos a partir da data da sua assinatura.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, aos ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(x.entidade || '')}<br><br>_________________________________<br>${R.esc(x.nomeEntidade || '')}</div></div>`
  },
  {
    id: 'cessacao', t: 'Despacho de Cessação de Comissão de Serviço', ic: '🔚', campos: [{ k: 'funcaoNova', l: 'Função que cessa', req: true, w: 3, deF: f => f.funcao }, { k: 'entidade', l: 'Entidade que assina', def: 'O Administrador do Distrito', w: 3 }, { k: 'nomeEntidade', l: 'Nome da entidade', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('DESPACHO')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p style="text-align:justify;text-indent:0"><b>${R.esc(f.nome)}</b>, ${R.esc(f.carreira || '')}, cessa o exercício da função de <b>${R.esc(x.funcaoNova || '')}</b>, para que havia sido nomead${f.sexo === 'F' ? 'a' : 'o'} em comissão de serviço, nos termos do Estatuto Geral dos Funcionários e Agentes do Estado (Lei n.º 4/2022, de 11 de Fevereiro) e do artigo 26 do Regulamento do SCR (Decreto n.º 36/2025).</p>
     <p style="text-indent:0">Este despacho produz efeitos a partir da data da sua assinatura.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, aos ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(x.entidade || '')}<br><br>_________________________________<br>${R.esc(x.nomeEntidade || '')}</div></div>`
  },
  {
    id: 'substituicao', t: 'Despacho de Substituição', ic: '🔄', campos: [{ k: 'funcaoNova', l: 'Função a exercer por substituição', req: true, w: 3 }, { k: 'aPartir', l: 'A partir de', t: 'date', w: 2 }, { k: 'motivo', l: 'Motivo da ausência do titular', def: 'gozo de férias', w: 3 }, { k: 'entidade', l: 'Entidade que assina', def: 'O Director do Serviço Distrital', w: 2 }, { k: 'nomeEntidade', l: 'Nome da entidade', w: 2 }],
    html: (f, x, i) => `${R.cabecalhoDoc('DESPACHO')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p style="text-align:justify;text-indent:0"><b>${R.esc(f.nome)}</b>, ${R.esc(f.carreira || '')}, é designad${f.sexo === 'F' ? 'a' : 'o'}, nos termos do artigo 24 do Regulamento do Subsistema de Carreiras e Remuneração (Decreto n.º 36/2025, de 28 de Outubro), para exercer, por substituição, a função de <b>${R.esc(x.funcaoNova || '')}</b>, a partir de ${R.extenso(x.aPartir) || '____________'}, em virtude de o titular se encontrar ausente por motivo de ${R.esc(x.motivo || '________')}, por período não superior a 365 dias.</p>
     <p style="text-indent:0">O desempenho da função por substituição por período igual ou superior a 30 dias confere direito ao vencimento da função (art. 24, n.º 5).</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, aos ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(x.entidade || '')}<br><br>_________________________________<br>${R.esc(x.nomeEntidade || '')}</div></div>`
  },
  {
    id: 'acumulacao', t: 'Proposta de Acumulação de Funções', ic: '➕', campos: [{ k: 'titular', l: 'Titular ausente (nome e função)', w: 3 }, { k: 'funcaoNova', l: 'Função a acumular', req: true, w: 3 }, { k: 'motivo', l: 'Motivo da ausência', w: 3 }, { k: 'aPartir', l: 'A partir de', t: 'date', w: 2 }, { k: 'destinatario', l: 'Destinatário', def: 'Senhor Administrador do Distrito de Marávia', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('INFORMAÇÃO-PROPOSTA')}<div class="doc">${R.blocoParecerDespacho()}
     <p>Informação-Proposta n.º ${R.esc(x.numero)}<br>Data: ${R.fd(x.data)}<br>Para: ${R.esc(x.destinatario || '')}<br><b>Assunto: Acumulação de funções – ${R.esc(x.funcaoNova || '')}</b></p>
     <p style="text-align:justify;text-indent:0">Ausentando-se por ${R.esc(x.motivo || '________')} ${R.esc(x.titular || 'o titular do cargo')}, proponho, nos termos do artigo 25 do Regulamento do Subsistema de Carreiras e Remuneração (Decreto n.º 36/2025, de 28 de Outubro), que as suas funções sejam acumuladas por <b>${R.esc(f.nome)}</b>, ${R.esc(f.carreira || '')}, ${R.esc(f.funcao || '')}, a partir de ${R.extenso(x.aPartir) || '__________'}, por período não superior a 180 dias, com direito ao subsídio de disponibilidade enquanto durar a acumulação.</p>
     <p style="text-indent:0">Existe disponibilidade financeira para o efeito.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, aos ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(i.cargoDirector || 'O Director do Serviço Distrital')}<br><br>_________________________________<br>${R.nomeAss(i, 'director')}</div></div>`
  },
  {
    id: 'destacamento', t: 'Despacho de Destacamento', ic: '↗️', campos: [{ k: 'destino', l: 'Organismo / sector de destino', req: true, w: 3 }, { k: 'funcaoNova', l: 'Função a exercer', w: 3 }, { k: 'entidade', l: 'Entidade que assina', def: 'O Administrador do Distrito', w: 3 }, { k: 'nomeEntidade', l: 'Nome da entidade', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('DESPACHO')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p style="text-align:justify;text-indent:0"><b>${R.esc(f.nome)}</b>, ${R.esc(f.carreira || '')}, do quadro do ${R.esc((R.cfg.instituicao || {}).servico || 'SDEJT')}, é destacad${f.sexo === 'F' ? 'a' : 'o'}, nos termos do Estatuto Geral dos Funcionários e Agentes do Estado (Lei n.º 4/2022, de 11 de Fevereiro) e do respectivo Regulamento, para <b>${R.esc(x.destino || '')}</b>${x.funcaoNova ? ', para exercer a função de ' + R.esc(x.funcaoNova) : ''}.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, aos ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(x.entidade || '')}<br><br>_________________________________<br>${R.esc(x.nomeEntidade || '')}</div></div>`
  },
  {
    id: 'guia', t: 'Guia de Marcha / Transferência', ic: '🧭', campos: [{ k: 'destino', l: 'Destino (serviço / escola)', req: true, w: 3 }, { k: 'motivo', l: 'Motivo', def: 'Transferência', w: 2 }, { k: 'apresentacao', l: 'Apresentar-se até', t: 'date', w: 2 }, { k: 'agregado', l: 'Acompanhado de (agregado familiar)', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('GUIA DE MARCHA')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <table><tr><th>Nome</th><td>${R.esc(f.nome)}</td></tr><tr><th>Carreira / nível</th><td>${R.esc(f.carreira || '')} ${R.nivelEsc(f)}</td></tr><tr><th>Função</th><td>${R.esc(f.funcao || '')}</td></tr><tr><th>Local de origem</th><td>${R.esc(R.local(f))}</td></tr><tr><th>Destino</th><td><b>${R.esc(x.destino || '')}</b></td></tr><tr><th>Motivo</th><td>${R.esc(x.motivo || '')}</td></tr><tr><th>Apresentar-se até</th><td>${R.fd(x.apresentacao)}</td></tr><tr><th>Acompanhado de</th><td>${R.esc(x.agregado || '–')}</td></tr><tr><th>Último vencimento pago</th><td>____________________</td></tr></table>
     <p style="text-align:justify;text-indent:0;margin-top:16px">Solicita-se às autoridades civis e militares que prestem ao portador o apoio de que necessitar para o cumprimento da presente guia.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(i.cargoDirector || 'O Director do Serviço Distrital')}<br><br>_________________________________<br>${R.nomeAss(i, 'director')}</div>
     <p style="margin-top:40px"><b>Apresentação no destino:</b> apresentou-se em ___/___/______ · Assinatura e carimbo: __________________</p></div>`
  },
  {
    id: 'colocacao', t: 'Nota de Colocação / Afectação', ic: '📍', campos: [{ k: 'destino', l: 'Escola / sector de colocação', req: true, w: 3 }, { k: 'funcaoNova', l: 'Função', def: 'Professor', w: 2 }, { k: 'aPartir', l: 'A partir de', t: 'date', w: 2 }, { k: 'destinatario', l: 'Dirigido a', def: 'Senhor Director da Escola', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('NOTA DE COLOCAÇÃO')}<div class="doc"><p>Nº ${R.esc(x.numero)}<br>Ao ${R.esc(x.destinatario || '')}<br><b>Assunto: Colocação de funcionário</b></p>
     <p style="text-align:justify;text-indent:0">Comunica-se a V. Ex.ª que <b>${R.esc(f.nome)}</b>, ${R.esc(f.carreira || '')}, foi colocad${f.sexo === 'F' ? 'a' : 'o'} na <b>${R.esc(x.destino || '')}</b> para exercer a função de ${R.esc(x.funcaoNova || '')}, a partir de ${R.extenso(x.aPartir) || '__________'}, devendo apresentar-se à Direcção da escola nessa data.</p>
     <p style="text-indent:0">Solicita-se a confirmação da apresentação e o registo no mapa de efectividade.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(i.cargoDirector || 'O Director do Serviço Distrital')}<br><br>_________________________________<br>${R.nomeAss(i, 'director')}</div></div>`
  },
  {
    id: 'ferias', t: 'Guia de Férias', ic: '🏖️', campos: [{ k: 'aPartir', l: 'Início das férias', t: 'date', req: true, w: 2 }, { k: 'ate', l: 'Fim das férias', t: 'date', req: true, w: 2 }, { k: 'local2', l: 'Local onde vai gozar as férias', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('GUIA DE FÉRIAS')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p style="text-align:justify;text-indent:0">Concede-se a <b>${R.esc(f.nome)}</b>, ${R.esc(f.carreira || '')}, ${R.esc(f.funcao || '')} na ${R.esc(R.local(f))}, o gozo de <b>${R.diasUteis(x.aPartir, x.ate)} dias úteis</b> de férias referentes ao ano de ${(x.aPartir || '').slice(0, 4)}, no período de ${R.extenso(x.aPartir)} a ${R.extenso(x.ate)}${x.local2 ? ', que irá gozar em ' + R.esc(x.local2) : ''}, devendo retomar o serviço no primeiro dia útil seguinte.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, ${R.extenso(x.data)}</p>
     <div style="text-align:center;margin-top:40px">${R.esc(i.cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}<br><br>_________________________________<br>${R.nomeAss(i, 'chefeRH')}</div></div>`
  },
  {
    // 2.16.1 (10.6): Ofício livre completo – referência, destinatário com morada, texto inicial e cópias
    id: 'livre', t: 'Ofício / Documento Livre', ic: '✉️', campos: [{ k: 'assunto', l: 'Assunto', req: true, w: 4 }, { k: 'destinatario', l: 'Destinatário', w: 2 }, { k: 'morada', l: 'Local do destinatário', def: '', w: 2 }, { k: 'referencia', l: 'Sua referência (opcional)', w: 2 }, { k: 'texto', l: 'Primeira frase do texto (opcional)', w: 4 }, { k: 'cc', l: 'C/c (cópias, separadas por vírgula)', w: 2 }],
    html: (f, x, i) => `${R.cabecalhoDoc('')}<div class="doc"><table style="width:100%;border:0;margin-bottom:10px"><tr><td style="border:0;vertical-align:top;width:50%">Nº ${R.esc(x.numero)}${x.referencia ? '<br>V/ Ref.ª: ' + R.esc(x.referencia) : ''}</td><td style="border:0;vertical-align:top">Ao(À) ${R.esc(x.destinatario || '________________')}<br>${R.esc(x.morada || '')}</td></tr></table><p><b>Assunto: ${R.esc(x.assunto || '')}</b></p><p style="text-align:justify;text-indent:0">${f && f.id ? 'Relativamente ao funcionário <b>' + R.esc(f.nome) + '</b>, ' + R.esc(f.carreira || '') + ', ' + R.esc(R.local(f)) + ', ' : ''}${R.esc(x.texto || '[escreva aqui o texto do documento]')}</p>
     <p style="text-align:justify;text-indent:0">Sem outro assunto de momento, apresentamos os nossos melhores cumprimentos.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, ${R.extenso(x.data)}</p><div style="text-align:center;margin-top:40px">${R.esc(i.cargoDirector || 'O Director do Serviço Distrital')}<br><br>_________________________________<br>${R.nomeAss(i, 'director')}</div>${x.cc ? '<p style="margin-top:24px;font-size:10pt">C/c: ' + String(x.cc).split(',').map(y => R.esc(y.trim())).filter(Boolean).join('; ') + '.</p>' : ''}</div>`
  },
  {
    // 2.16.1 (10.6): Declaração de Efectividade (mensal) – exigida para o processamento do salário
    id: 'efectividade', t: 'Declaração de Efectividade (mensal)', ic: '🗓️', campos: [{ k: 'mes', l: 'Mês', def: (() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][d.getMonth()]; })(), w: 2 }, { k: 'ano', l: 'Ano', def: String(new Date(Date.now() - 20 * 864e5).getFullYear()), w: 1 }, { k: 'faltas', l: 'Faltas no mês', def: 'sem faltas', w: 3 }, { k: 'finalidade', l: 'Finalidade', def: 'processamento do salário', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('DECLARAÇÃO DE EFECTIVIDADE')}<div class="doc"><p style="text-align:right">Nº ${R.esc(x.numero)}</p>
     <p style="text-align:justify;text-indent:0">Para os devidos efeitos, declara-se que <b>${R.esc(f.nome)}</b>, portador${f.sexo === 'F' ? 'a' : ''} do Bilhete de Identidade n.º ${R.esc(f.bi || '________________')}, NUIT ${R.esc(f.nuit || '________')}, funcionári${f.sexo === 'F' ? 'a' : 'o'} na carreira de <b>${R.esc(f.carreira || '')}</b>${R.nivelEsc(f) ? ', nível ' + f.nivelTSU + ', escalão ' + f.escalaoTSU : ''}, ${R.local(f) ? 'em exercício de funções na ' + R.esc(R.local(f)) + ', ' : ''}esteve <b>efectiv${f.sexo === 'F' ? 'a' : 'o'}</b> no mês de <b>${R.esc(x.mes || '')} de ${R.esc(x.ano || '')}</b>, ${R.esc(x.faltas || 'sem faltas')}.</p>
     <p style="text-align:justify;text-indent:0">Por ser verdade, passa-se a presente declaração, que vai assinada e autenticada com o carimbo a óleo em uso neste Serviço, destinada a ${R.esc(x.finalidade || '')}.</p>
     <p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Fíngoe')}, ${R.extenso(x.data)}</p>
     <div class="assin" style="text-align:center;margin-top:40px">${R.esc(i.cargoDirector || 'O Director do Serviço Distrital')}<br><br>_________________________________<br>${R.nomeAss(i, 'director')}</div></div>`
  },
];


/* ---- Modelos do SDEJT-Marávia (2025–2026): textos com base nos documentos usados pela Repartição ---- */
R.enqTexto = f => `enquadrad${f.sexo === 'F' ? 'a' : 'o'} na Carreira de ${R.esc(f.carreira || '________')}${f.classe ? ', Classe ' + R.esc(f.classe) : ''}${f.escalao ? ', Escalão ' + R.esc(f.escalao) : ''}${f.nivelTSU ? ' (nível ' + R.esc(f.nivelTSU) + (f.escalaoTSU || '') + ' da TSU)' : ''}, cadastrad${f.sexo === 'F' ? 'a' : 'o'} com o NUIT ${R.esc(f.nuit || '__________')}`;
R.sr = f => f.sexo === 'F' ? 'a Senhora' : 'o Senhor';
R.blocoParecerDespacho = () => `<table class="bloco-pd" style="width:100%;border-collapse:collapse;margin:8px 0;table-layout:fixed"><tr><td style="border:1px solid #555;width:50%;padding:4px 6px;text-align:center"><b>PARECER</b></td><td style="border:1px solid #555;width:50%;padding:4px 6px;text-align:center"><b>DESPACHO</b></td></tr><tr><td style="border:1px solid #555;height:130px;vertical-align:bottom;padding:6px;font-size:10pt">Data: ____/____/________<br><br>_____________________________</td><td style="border:1px solid #555;height:130px;vertical-align:bottom;padding:6px;font-size:10pt">Data: ____/____/________<br><br>_____________________________</td></tr></table>`; /* 2.16.0 (10.3): duas colunas; a 2.ª linha, mais alta, é para o dirigente escrever e assinar */
R.cabProposta = (titulo, numero, data, para) => `${R.blocoParecerDespacho()}
  <p style="text-align:left"><b>${titulo} Nº ${R.esc(numero)}</b></p><p style="text-align:left">Data: ${R.fd(data) || '____/____/______'} &nbsp;&nbsp;&nbsp; Para: ${R.esc(para)}</p>`;
/* 2.14 – E: linha da carreira por baixo do nome de quem assina (Configuração › Instituição e Assinaturas) */
R.nomeAss = (i, k) => { i = i || {}; const c = k === 'chefeRH' ? i.carreiraChefeRH : k === 'director' ? i.carreiraDirector : i['carreira' + k[0].toUpperCase() + k.slice(1)]; return R.esc(i[k] || '') + (c ? '<br><i>/' + R.esc(c) + '/</i>' : ''); };
R.assinaturaDir = i => `<div style="text-align:center;margin-top:36px">O Director do Serviço Distrital<br><br>_________________________________<br>${R.nomeAss(i, 'director')}</div>`;
R.assinaturaAdm = x => `<div style="text-align:center;margin-top:36px">${R.esc(x.entidade || 'O Administrador Distrital')}<br><br>_________________________________<br>${R.esc(x.nomeEntidade || '')}${x.carreiraEntidade ? '<br><i>/' + R.esc(x.carreiraEntidade) + '/</i>' : ''}</div>`;
R.cabGabinete = sub => { const i = R.cfg.instituicao || {}; return `<div style="text-align:center;font-family:'Times New Roman',serif;line-height:1.15;margin-bottom:16px">${R.cfg.semEmblema ? '' : '<img src="emblema.png" alt="Emblema da República de Moçambique" style="height:72px"><br>'}<b>${R.esc(i.republica || 'REPÚBLICA DE MOÇAMBIQUE')}</b><br>${R.esc(i.provincia || 'PROVÍNCIA DE TETE')}<br>${R.esc(i.governo || 'GOVERNO DO DISTRITO DE MARÁVIA')}<br><b>GABINETE DO ADMINISTRADOR</b>${sub ? `<div style="margin-top:12px;font-weight:bold">${R.esc(sub)}</div>` : ''}</div>`; };
const ADM = [{ k: 'entidade', l: 'Entidade que assina o despacho', def: 'O Administrador Distrital', w: 3 }, { k: 'nomeEntidade', l: 'Nome da entidade', w: 3 }, { k: 'carreiraEntidade', l: 'Carreira da entidade (opcional)', w: 3 }];
R.MODELOS.push(
  {
    id: 'np', t: 'Nomeação Provisória (Proposta, Despacho e Diploma)', ic: '🆕', campos: [{ k: 'lugar', l: 'Classificação no concurso (ex.: 13º)', w: 2 }, { k: 'anoConcurso', l: 'Ano do concurso', def: String(new Date().getFullYear() - 1), w: 2 }, { k: 'br', l: 'Publicação da lista (BR)', def: 'II Série n.º ___, de __/__/____', w: 3 }, { k: 'categoria', l: 'Categoria / grupo salarial (diploma)', w: 3 }, { k: 'colocacao', l: 'Fica colocado em', deF: f => R.local(f), w: 3 }].concat(ADM),
    html: (f, x, i) => `${R.cabecalhoDoc('')}${R.cabProposta('INFORMAÇÃO/PROPOSTA', x.numero, x.data, 'Exmo. Senhor Administrador Distrital')}<div class="doc">
     <p><b>Assunto: Nomeação provisória.</b></p>
     <p style="text-align:justify">Havendo necessidade de se preencherem as vagas existentes na Carreira de Docente, neste Serviço, propõe-se a V. Ex.ª, nos termos do n.º 1 do artigo 19 do Estatuto Geral dos Funcionários e Agentes do Estado, a nomeação provisória d${R.sr(f).slice(1)} <b>${R.esc(f.nome)}</b>, classificad${f.sexo === 'F' ? 'a' : 'o'} em ${R.esc(x.lugar || '___')} lugar na lista dos aprovados no concurso de ingresso do ano de ${R.esc(x.anoConcurso || '____')} para a Carreira de ${R.esc(f.carreira || '________')}${f.classe ? ', Classe ' + R.esc(f.classe) : ''}${f.escalao ? ', Escalão ' + R.esc(f.escalao) : ''}, cuja lista definitiva foi publicada no Boletim da República, ${R.esc(x.br || '')}.</p>
     <p style="text-align:justify">${f.sexo === 'F' ? 'A candidata' : 'O candidato'} apresentou a documentação necessária para o seu provimento e irá ocupar as vagas resultantes dos limites atribuídos pela Direcção Provincial de Educação de Tete, para as quais existe disponibilidade financeira e lugar no quadro de pessoal.</p>
     <p style="text-align:justify">Neste contexto, propõe-se que seja autorizado o ingresso no Aparelho do Estado, nos termos do artigo 51 do Estatuto Geral dos Funcionários e Agentes do Estado, conjugado com o n.º 1 do artigo 61 do Regulamento do mesmo Estatuto.</p>
     <p>Ao mais alto critério de V. Ex.ª, melhor decidirá.</p>${R.assinaturaDir(i)}</div>
     <div class="quebra"></div>${R.cabGabinete('DESPACHO Nº ______/' + (x.data || '').slice(0, 4))}<div class="doc">
     <p style="text-align:justify"><b>${R.esc(f.nome)}</b>, cadastrad${f.sexo === 'F' ? 'a' : 'o'} com o NUIT ${R.esc(f.nuit || '__________')}, nomead${f.sexo === 'F' ? 'a' : 'o'} provisoriamente para a Carreira de ${R.esc(f.carreira || '')}${f.classe ? ', Classe ' + R.esc(f.classe) : ''}${f.escalao ? ', Escalão ' + R.esc(f.escalao) : ''}, nos termos do artigo 51 do Estatuto Geral dos Funcionários e Agentes do Estado, conjugado com o n.º 1 do artigo 61 do Regulamento do mesmo Estatuto, e da alínea a) do n.º 2 do artigo 2 do Decreto n.º 5/2006, de 12 de Abril.</p>
     <p style="text-align:justify">Neste acto declara-se a urgente conveniência de serviço, nos termos da alínea a) do n.º 1 do artigo 74 da Lei n.º 14/2014, de 14 de Agosto, republicada pela Lei n.º 8/2015, de 6 de Outubro.</p>
     <p style="text-align:center;margin-top:24px">${R.esc(i.local || 'Marávia')}, aos ____ de ____________ de ${(x.data || '').slice(0, 4)}</p>${R.assinaturaAdm(x)}</div>
     <div class="quebra"></div>${R.cabGabinete('DIPLOMA DE PROVIMENTO')}<div class="doc">
     <p style="font-size:12px;text-align:left;border:1px solid #777;padding:6px;width:55%">A despesa tem cabimento na dotação inscrita no sector n.º ${R.esc((f.folhaSalario || {}).organico || '04F090441')}, Capítulo 1.1.1.0.01, Artigo ____, n.º ____ do Orçamento corrente do ano.<br><br>_____/_____/________ &nbsp; ______________________</p>
     <p style="text-align:justify"><b>${R.esc(f.nome)}</b>, cadastrad${f.sexo === 'F' ? 'a' : 'o'} com o NUIT ${R.esc(f.nuit || '__________')}, nomead${f.sexo === 'F' ? 'a' : 'o'} por despacho de ____/____/______ do Excelentíssimo Senhor Administrador Distrital, para exercer a função de ${R.esc(f.carreira || '')}${f.classe ? ', Classe ' + R.esc(f.classe) : ''}${f.escalao ? ', Escalão ' + R.esc(f.escalao) : ''}${x.categoria ? ', na Categoria de ' + R.esc(x.categoria) : ''}, nos termos do artigo 51 do Estatuto Geral dos Funcionários e Agentes do Estado, conjugado com o n.º 1 do artigo 61 do Regulamento do mesmo Estatuto, e da alínea a) do n.º 2 do artigo 2 do Decreto n.º 5/2006, de 12 de Abril.</p>
     <p style="text-align:justify">Neste acto declara-se a urgente conveniência de serviço, nos termos da alínea a) do n.º 1 do artigo 74 da Lei n.º 14/2014, de 14 de Agosto, republicada pela Lei n.º 8/2015, de 6 de Outubro.</p>
     <p>Forma de provimento: <b>Nomeação Provisória</b>.<br>Observação: Fica colocad${f.sexo === 'F' ? 'a' : 'o'} n${/^(Escola|EP|EB|ES)/.test(x.colocacao || '') ? 'a' : 'o'} ${R.esc(x.colocacao || '')}.</p>
     <p style="text-align:center;margin-top:24px">${R.esc(i.local || 'Marávia')}, aos ____ de ____________ de ${(x.data || '').slice(0, 4)}</p>${R.assinaturaAdm(x)}</div>`
  },
  {
    id: 'propcomissao', t: 'Proposta de Nomeação em Comissão de Serviço', ic: '🏅', campos: [{ k: 'funcaoNova', l: 'Função (ex.: Director Adjunto Pedagógico)', req: true, w: 3 }, { k: 'destino', l: 'Escola / unidade', deF: f => R.local(f), w: 3 }, { k: 'para', l: 'Dirigida a', def: 'Sua Excelência o Senhor Governador Provincial', w: 3 }, { k: 'entidade', l: 'Quem propõe', def: 'O Administrador Distrital', w: 3 }, { k: 'nomeEntidade', l: 'Nome de quem propõe', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('')}${R.cabProposta('INFORMAÇÃO/PROPOSTA', x.numero, x.data, x.para)}<div class="doc"><p><b>Assunto: Designação em comissão de serviço.</b></p><p>Excelência,</p>
     <p style="text-align:justify">Encontrando-se vaga a função de ${R.esc(x.funcaoNova || '')} da ${R.esc(x.destino || '')}, proponho a V. Ex.ª, nos termos dos n.ºs 1 e 2 do Decreto n.º 5/2006, de 12 de Abril, conjugado com os n.ºs 1 e 2 do artigo 41 do Estatuto Geral dos Funcionários e Agentes do Estado e com o artigo 50 do Regulamento do mesmo Estatuto, a nomeação em comissão de serviço d${R.sr(f).slice(1)} <b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, para exercer a função de ${R.esc(x.funcaoNova || '')} da ${R.esc(x.destino || '')}, por possuir os requisitos exigidos no qualificador profissional para este cargo.</p>
     <p>Ao mais alto critério de V. Ex.ª, melhor decidirá.</p>${R.assinaturaAdm(x)}</div>`
  },
  {
    id: 'propcessacao', t: 'Proposta e Despacho de Cessação de Funções', ic: '⏹️', campos: [{ k: 'funcaoNova', l: 'Função que cessa', req: true, deF: f => f.funcao, w: 3 }, { k: 'destino', l: 'Escola / unidade', deF: f => R.local(f), w: 3 }, { k: 'motivo', l: 'Fundamento', def: 'Por necessidade de serviço', w: 3 }].concat(ADM),
    html: (f, x, i) => `${R.cabecalhoDoc('')}${R.cabProposta('INFORMAÇÃO/PROPOSTA', x.numero, x.data, 'Exmo. Senhor Administrador Distrital')}<div class="doc"><p><b>Assunto: Cessação de funções.</b></p>
     <p style="text-align:justify">${R.esc(x.motivo || 'Por necessidade de serviço')}, tenho a honra de propor a V. Ex.ª a cessação de funções de ${R.esc(x.funcaoNova || '')} da ${R.esc(x.destino || '')} ${R.sr(f).replace(/^o/, 'ao').replace(/^a Senhora/, 'à Senhora')} <b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, nos termos do n.º 4 do artigo 41 do Estatuto Geral dos Funcionários e Agentes do Estado.</p>
     <p>Ao mais alto critério de V. Ex.ª, melhor decidirá.</p>${R.assinaturaDir(i)}</div>
     <div class="quebra"></div>${R.cabGabinete('DESPACHO Nº ______/' + (x.data || '').slice(0, 4))}<div class="doc"><p style="text-align:justify"><b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, cessa a função de ${R.esc(x.funcaoNova || '')} da ${R.esc(x.destino || '')}.</p>
     <p style="text-align:center;margin-top:24px">${R.esc(i.local || 'Marávia')}, aos ____ de ____________ de ${(x.data || '').slice(0, 4)}</p>${R.assinaturaAdm(x)}</div>`
  },
  {
    id: 'ordemservico', t: 'Ordem de Serviço (Transferência Interna/Externa)', ic: '📌', campos: [{ k: 'destino', l: 'Destino', def: 'Serviço Distrital de Educação, Juventude e Tecnologia', req: true, w: 4 }, { k: 'finalidade', l: 'Finalidade', def: 'para receber nova afectação', w: 3 }],
    html: (f, x, i) => `${R.cabecalhoDoc('ORDEM DE SERVIÇO Nº ' + x.numero)}<div class="doc">
     <p style="text-align:justify">Por incumbência de função, nos termos da alínea g) do artigo 54 do Decreto n.º 11/2005, de 10 de Junho, conjugado com o n.º 2 do artigo 64 do Regulamento do Estatuto Geral dos Funcionários e Agentes do Estado, transfiro ${R.sr(f)} <b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, funcionári${f.sexo === 'F' ? 'a' : 'o'} em exercício na ${R.esc(R.local(f))}, para o ${R.esc(x.destino || '')}, ${R.esc(x.finalidade || '')}.</p>
     <p style="text-align:justify">A presente Ordem de Serviço entra imediatamente em vigor.</p>
     <p style="text-align:center;margin-top:24px">${R.esc(i.local || 'Marávia')}, ${R.extenso(x.data)}</p>${R.assinaturaDir(i)}</div>`
  },
  {
    id: 'transexterna', t: 'Informação/Parecer de Transferência Externa', ic: '🚚', campos: [{ k: 'destino', l: 'Serviço de destino', req: true, def: 'Serviço Distrital de Educação, Juventude e Tecnologia de ', w: 4 }, { k: 'motivo', l: 'Motivo invocado', w: 4 }, { k: 'parecer', l: 'Parecer', def: 'favorável', w: 2 }],
    html: (f, x, i) => `${R.cabecalhoDoc('')}${R.cabProposta('INFORMAÇÃO/PARECER', x.numero, x.data, 'Exmo. Senhor Administrador Distrital')}<div class="doc"><p><b>Assunto: Transferência externa.</b></p><p>Excelentíssimo,</p>
     <p style="text-align:justify">Em requerimento dirigido a V. Ex.ª, ${R.sr(f)} <b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, em exercício na ${R.esc(R.local(f))}, pretende transferir-se para o ${R.esc(x.destino || '')}, nos termos do n.º 2 dos artigos 1 e 2 do Decreto n.º 5/2006, de 12 de Abril, conjugado com os n.ºs 1 e 3 do artigo 19 do Regulamento do Estatuto Geral dos Funcionários e Agentes do Estado${x.motivo ? ', por motivo de ' + R.esc(x.motivo) : ''}.</p>
     <p style="text-align:justify">Neste contexto, somos de parecer ${R.esc(x.parecer || 'favorável')}.</p><p>Ao mais alto critério de V. Ex.ª, melhor decidirá.</p>${R.assinaturaDir(i)}</div>`
  },
  {
    id: 'despconjunto', t: 'Despacho Conjunto de Transferência entre Distritos', ic: '🤝', campos: [{ k: 'destino', l: 'Serviço de destino', req: true, def: 'Serviço Distrital de Educação, Juventude e Tecnologia de ', w: 4 }, { k: 'distritoDestino', l: 'Distrito de destino', req: true, w: 2 }, { k: 'nomeEntidade', l: 'Administrador de Marávia', w: 3 }, { k: 'nomeEntidade2', l: 'Administrador(a) do distrito de destino', w: 3 }],
    html: (f, x, i) => `<div style="text-align:center;font-family:'Times New Roman',serif;line-height:1.15;margin-bottom:16px">${R.cfg.semEmblema ? '' : '<img src="emblema.png" alt="Emblema da República de Moçambique" style="height:72px"><br>'}<b>REPÚBLICA DE MOÇAMBIQUE</b><br>${R.esc((R.cfg.instituicao || {}).provincia || 'PROVÍNCIA DE TETE')}<br>GOVERNO DO DISTRITO DE MARÁVIA<br>E<br>GOVERNO DO DISTRITO DE ${R.esc((x.distritoDestino || '________').toUpperCase())}<div style="margin-top:12px;font-weight:bold">DESPACHO Nº ______/GDM/${(x.data || '').slice(0, 4)}</div></div><div class="doc">
     <p style="text-align:justify">No uso das competências conferidas pelo n.º 2 do artigo 1 do Decreto n.º 5/2006, de 12 de Abril, transfiro ${R.sr(f)} <b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, em exercício na ${R.esc(R.local(f))}, para o ${R.esc(x.destino || '')}, nos termos dos n.ºs 1 e 3 do artigo 19 do Regulamento do Estatuto Geral dos Funcionários e Agentes do Estado.</p>
     <table style="width:100%;margin-top:30px;border:0"><tr><td style="border:0;text-align:center;width:50%">Marávia, aos ___ de ________ de ${(x.data || '').slice(0, 4)}<br>O Administrador do Distrito de Marávia<br><br>________________________<br>${R.esc(x.nomeEntidade || '')}</td><td style="border:0;text-align:center">${R.esc(x.distritoDestino || '')}, aos ___ de ________ de ${(x.data || '').slice(0, 4)}<br>O(A) Administrador(a) do Distrito de ${R.esc(x.distritoDestino || '')}<br><br>________________________<br>${R.esc(x.nomeEntidade2 || '')}</td></tr></table></div>`
  },
  {
    id: 'autoentrega', t: 'Auto de Entrega de Pastas e Posse de Nova Direcção', ic: '🗂️', campos: [{ k: 'destino', l: 'Escola', deF: f => R.local(f), req: true, w: 3 }, { k: 'funcaoNova', l: 'Função', def: 'Director', w: 2 }, { k: 'cessante', l: 'Nome de quem cessa', req: true, w: 3 }, { k: 'despCessacao', l: 'Data do despacho de cessação', t: 'date', w: 2 }, { k: 'despNomeacao', l: 'Data do despacho de nomeação', t: 'date', w: 2 }, { k: 'posto', l: 'Posto Administrativo', w: 2 }],
    html: (f, x, i) => `${R.cabecalhoDoc('AUTO DE ENTREGA')}<div class="doc">
     <p style="text-align:justify">Procede-se hoje, aos ____ de ____________ de ${(x.data || '').slice(0, 4)}, nos termos do n.º 1 dos artigos 20 e 23, ambos do Estatuto Geral dos Funcionários e Agentes do Estado, à entrega de pastas e transmissão de poderes para a nova direcção da ${R.esc(x.destino || '')}${x.posto ? ', do Posto Administrativo de ' + R.esc(x.posto) : ''}.</p>
     <p style="text-align:justify">Por despacho de ${R.fd(x.despCessacao) || '___/___/______'} do Senhor Administrador do Distrito, cessa as funções que vinha exercendo como ${R.esc(x.funcaoNova || 'Director')} da ${R.esc(x.destino || '')} ${R.esc(x.cessante || '________________')}, e para o seu lugar foi nomead${f.sexo === 'F' ? 'a' : 'o'} ${R.sr(f)} <b>${R.esc(f.nome)}</b>, ${R.enqTexto(f)}, à luz do despacho de ${R.fd(x.despNomeacao) || '___/___/______'}.</p>
     <p style="text-align:justify">De acordo com as normas vigentes, todo o dirigente que cessa funções de direcção, chefia ou confiança deve fazer a entrega dos bens que estejam a seu cargo e transmitir as informações de que tenha conhecimento ao novo empossado. Nesta conformidade, o presente acto de entrega cumpre as regras estabelecidas.</p>
     <p style="text-align:justify">Cumpridas as disposições legais, é realizado o presente acto de entrega em cerimónia, orientada por ______________________ e ______________________, Chefe da Repartição de Recursos Humanos. Para constar, lavrou-se o presente auto que, depois de conferido, vai ser assinado por quem o redigiu, pelo cessante, pel${f.sexo === 'F' ? 'a nova directora nomeada' : 'o novo director nomeado'} e pelo Chefe do Posto Administrativo.</p>
     <p style="text-align:center;margin-top:24px">${R.esc(x.posto || i.local || 'Marávia')}, aos ____ de ____________ de ${(x.data || '').slice(0, 4)}</p>
     <table style="width:100%;margin-top:26px;border:0"><tr><td style="border:0;text-align:center">Entreguei<br><br>_____________________<br>${R.esc(x.cessante || '')}</td><td style="border:0;text-align:center">Recebi<br><br>_____________________<br>${R.esc(f.nome)}</td></tr><tr><td style="border:0;text-align:center;padding-top:26px">${R.esc(i.cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}<br><br>_____________________<br>${R.nomeAss(i, 'chefeRH')}</td><td style="border:0;text-align:center;padding-top:26px">O Chefe do Posto Administrativo<br><br>_____________________</td></tr></table></div>`
  });

/* 2.16.0 (10.5): numeração própria por tipo de documento (séries anuais). Cada série tem o seu código
   (ex.: 007/GF/RRH/SDEJT-M/2026 para a 7.ª guia de férias do ano). Os documentos antigos, sem série,
   contam na série «Geral». As séries e os códigos podem ser mudados em Configuração › Documentos
   (R.cfg.seriesDoc = { serie: { nome, codigo } }). */
R.SERIES_DOC = [
  ['proposta', 'PROP', 'Propostas e Informações', /PROPOSTA|INFORMAÇÃO|PARECER/i],
  ['guia-ferias', 'GF', 'Guias de Férias', /FÉRIAS/i],
  ['guia-marcha', 'GM', 'Guias de Marcha', /MARCHA/i],
  ['nota', 'NOTA', 'Notas (colocação, apresentação)', /^NOTA|NOTA DE/i],
  ['oficio', 'OF', 'Ofícios', /OFÍCIO/i],
  ['despacho', 'DESP', 'Despachos', /DESPACHO/i],
  ['declaracao', 'DECL', 'Declarações e Certidões', /DECLARAÇÃO|CERTIDÃO|ATESTADO/i],
  ['ordem', 'OS', 'Ordens de Serviço', /ORDEM DE SERVIÇO/i],
  ['emissao', 'EM', 'Recibos e Emissões', /^emissao-/i]
];
R.serieDoc = mod => { if (!mod) return 'geral'; const t = String(mod.t || mod.titulo || '') + ' ' + String(mod.id || mod.modelo || ''); const s = R.SERIES_DOC.find(x => x[3].test(t) || x[3].test(String(mod.id || mod.modelo || ''))); return s ? s[0] : 'geral'; };
R.codigoSerie = serie => { const c = ((R.cfg.seriesDoc || {})[serie] || {}).codigo; if (c) return c; const s = R.SERIES_DOC.find(x => x[0] === serie); return s ? s[1] : ''; };
R.proximoNumeroDoc = (mod) => {
  const ano = new Date().getFullYear(), serie = R.serieDoc(mod);
  const n = R.dados.documentos.filter(d => String(d.ano) === String(ano) && (d.serie || 'geral') === serie).reduce((m, d) => Math.max(m, +d.seq || 0), 0) + 1;
  return { seq: n, ano, serie, numero: R.formatarNumeroDoc(n, serie, ano) };
};
R.formatarNumeroDoc = (n, serie, ano) => { const cod = R.codigoSerie(serie); return String(n).padStart(3, '0') + (cod ? '/' + cod : '') + '/RRH/' + ((R.cfg.instituicao || {}).sigla || 'SDEJT-M') + '/' + ano; };

R.rota('/documentos', function (el) {
  const st = R.estado.docs = R.estado.docs || { modelo: 'declaracao' };
  const fq = R.q.get('f'); if (fq) st.func = fq;
  const mq = R.q.get('modelo'); if (mq && R.MODELOS.some(m => m.id === mq)) { if (st.modelo !== mq) st.extra = {}; st.modelo = mq; }
  const mod = R.MODELOS.find(m => m.id === st.modelo) || R.MODELOS[0];
  const f = R.porId('funcionarios', st.func) || null;
  const num = R.proximoNumeroDoc(mod);
  const extra = Object.assign({ data: R.hoje(), numero: num.numero }, st.extra || {});
  mod.campos.forEach(c => { if (extra[c.k] == null || extra[c.k] === '') extra[c.k] = c.deF && f ? c.deF(f) : (c.def || ''); });
  el.innerHTML = R.cabPagina('Documentos e Modelos', 'Gere declarações, despachos e guias a partir da ficha, com referências legais actualizadas (EGFAE 2022, SCR 2025). O texto pode ser editado antes de imprimir ou guardar em Word.') +
    (st.corrigir ? `<div class="caixa-info aviso">${R.ic('pencil', 'p')} A corrigir o documento n.º <b>${R.esc((R.porId('documentos', st.corrigir) || {}).numero || '')}</b>. Ao imprimir ou guardar, o registo é actualizado e a versão anterior fica no histórico. <a href="#" id="d-cancelar-corr">Cancelar a correcção</a></div>` : '') +
    `<div class="grelha" style="grid-template-columns:270px minmax(0,1fr)"><div class="cartao" style="padding:8px">${R.MODELOS.map(m => `<a class="alerta-item" style="margin-bottom:4px;${m.id === mod.id ? 'background:var(--verde-claro);font-weight:600' : ''}" data-m="${m.id}"><span class="ic">${m.ic}</span><span>${m.t}</span></a>`).join('')}
     <h4 style="margin:14px 8px 6px">Documentos emitidos</h4><a class="alerta-item" data-reg><span class="ic">📚</span><span>Livro de registo (${R.dados.documentos.length})</span></a></div>
     <div><div class="cartao"><div class="form"><div class="campo w4"><label>Funcionário</label><div style="display:flex;gap:6px"><input readonly value="${R.esc(f ? f.nome : '')}" placeholder="Escolha o funcionário…" id="d-func" style="cursor:pointer"><button class="btn" id="d-esc">Escolher</button></div></div>
      <div class="campo w2"><label>Nº do documento</label><input data-x="numero" value="${R.esc(extra.numero)}"></div><div class="campo w2"><label>Data</label><input type="date" data-x="data" value="${R.esc(extra.data)}"></div>
      ${mod.campos.map(c => `<div class="campo w${c.w || 3}"><label>${R.esc(c.l)}${c.req ? ' <span class="obr">*</span>' : ''}</label><input ${c.t ? 'type="' + c.t + '"' : ''} data-x="${c.k}" value="${R.esc(extra[c.k] || '')}"></div>`).join('')}</div>
      <div class="accoes" style="margin-top:10px"><button class="btn" id="d-ger">↻ Actualizar Texto</button><button class="btn" id="d-varios">👥 Gerar para Vários</button><button class="btn" id="d-word">⬇ Guardar em Word</button><button class="btn prim" id="d-imp">🖨 Imprimir e Registar</button></div></div>
      ${R.barraEditor('#d-doc')}<div class="doc-editavel" id="d-doc" contenteditable="true" spellcheck="true" lang="pt">${f || mod.id === 'livre' ? mod.html(f || {}, extra, R.cfg.instituicao || {}) : '<p class="mudo" style="font-family:Segoe UI">Escolha um funcionário para gerar o documento.</p>'}</div></div></div>`;
  R.$$('[data-m]').forEach(a => a.onclick = () => { st.modelo = a.dataset.m; st.extra = {}; R.irPara('#/documentos'); });
  R.$('[data-reg]').onclick = R.livroDocumentos;
  const escolher = async () => { const id = await R.escolherFuncionario(); if (id) { st.func = id; R.irPara('#/documentos'); } };
  R.$('#d-esc').onclick = escolher; R.$('#d-func').onclick = escolher;
  const cc = R.$('#d-cancelar-corr'); if (cc) cc.onclick = e => { e.preventDefault(); st.corrigir = null; st.extra = {}; R.encaminhar(); };
  const lerExtra = () => { const o = {}; R.$$('[data-x]').forEach(i => o[i.dataset.x] = i.value); st.extra = o; return o; };
  R.$('#d-ger').onclick = () => { const x = lerExtra(); R.$('#d-doc').innerHTML = mod.html(f || {}, x, R.cfg.instituicao || {}); };
  const registar = async () => {
    const x = lerExtra(); const m = /^(\d+)\//.exec(x.numero);
    const reg = { modelo: mod.id, titulo: mod.t, serie: R.serieDoc(mod), numero: x.numero, seq: m ? +m[1] : num.seq, ano: (x.data || '').slice(0, 4) || num.ano, data: x.data, hora: new Date().toTimeString().slice(0, 5), funcionarioId: f ? f.id : '', funcionarioNome: f ? f.nome : '', campos: x, html: (R.$('#d-doc') || {}).innerHTML || '' };
    // 2.13 – corrigir um documento já emitido: o registo é actualizado e a versão anterior fica guardada
    if (st.corrigir) { const ant = R.porId('documentos', st.corrigir); if (ant) { Object.assign(reg, { id: ant.id, seq: ant.seq, ano: ant.ano, numero: x.numero || ant.numero, corrigido: true }); } st.corrigir = null; }
    await R.gravar('documentos', reg, true); st.extra = {};
  };
  R.$('#d-imp').onclick = async () => { if (mod.emitir) { if (!f) return R.aviso('Escolha um funcionário.', 'erro'); return mod.emitir(f); } if (!f && mod.id !== 'livre') return R.aviso('Escolha um funcionário.', 'erro'); R.imprimir(R.$('#d-doc').innerHTML, mod.t + (f ? ' – ' + f.nome : '')); await registar(); R.aviso('Documento registado no livro.', 'ok'); setTimeout(() => R.encaminhar(), 800); };
  R.$('#d-varios').onclick = async () => { if (mod.emitir) return R.aviso('Este documento leva código QR e emite-se um de cada vez (escolha o funcionário e carregue em «Guardar em Word»).', 'erro');
    const ids = await R.escolherVarios('Gerar «' + mod.t + '» para vários funcionários'); if (!ids || !ids.length) return;
    const x = lerExtra(); const base = R.proximoNumeroDoc(mod); const html = []; const regs = [];
    ids.forEach((id, k) => { const fx = R.porId('funcionarios', id); const xx = Object.assign({}, x); mod.campos.forEach(c => { if (c.deF) xx[c.k] = c.deF(fx); }); xx.numero = R.formatarNumeroDoc(base.seq + k, base.serie, base.ano); html.push(mod.html(fx, xx, R.cfg.instituicao || {})); regs.push({ modelo: mod.id, titulo: mod.t, serie: base.serie, numero: xx.numero, seq: base.seq + k, ano: base.ano, data: xx.data, funcionarioId: fx.id, funcionarioNome: fx.nome, campos: xx }); });
    R.$('#d-doc').innerHTML = html.join('<div class="quebra"></div>');
    if (await R.confirmar(`Foram gerados ${ids.length} documentos (n.º ${regs[0].numero} a ${regs[regs.length - 1].numero}). Registar no livro de documentos?`)) { await R.gravar('documentos', regs, true); R.aviso('Registados no livro.', 'ok'); }
  };
  R.$('#d-word').onclick = async () => { if (mod.emitir) { if (!f) return R.aviso('Escolha um funcionário.', 'erro'); return mod.emitir(f); } if (!f && mod.id !== 'livre') return R.aviso('Escolha um funcionário.', 'erro'); R.baixarWord(mod.t + (f ? ' - ' + f.nome : ''), R.$('#d-doc').innerHTML, mod.t); await registar(); };
});

R.livroDocumentos = function () {
  // 2.13 – data e hora, quem emitiu e quem alterou; reabrir para corrigir, ver versões e eliminar
  // 2.14.3 (106): filtros por funcionário, tipo de documento, mês e quem emitiu; reabrir e reemitir
  const podeEl = d => R.pode('gestor') || d.criadoPor === (R.eu || {}).utilizador;
  const lf = R.estado.livroFiltros = R.estado.livroFiltros || { func: '', tipo: '', mes: '', por: '' };
  R.modal({
    titulo: 'Livro de Registo de Documentos Emitidos', largura: 'largo',
    corpo: `<div class="barra-filtros" style="flex-wrap:wrap">
      <label style="flex:1">Pesquisa<input type="search" id="lv-q" value="${R.esc(lf.q || '')}" placeholder="n.º, título, funcionário…"></label>
      <label>Funcionário<select id="lv-func"><option value="">Todos</option>${R.uniq((R.dados.documentos || []).map(d => d.funcionarioNome).filter(Boolean)).sort().map(n => `<option ${lf.func === n ? 'selected' : ''}>${R.esc(n)}</option>`).join('')}</select></label>
      <label>Tipo<select id="lv-tipo"><option value="">Todos</option>${R.uniq((R.dados.documentos || []).map(d => d.titulo).filter(Boolean)).sort().map(n => `<option ${lf.tipo === n ? 'selected' : ''}>${R.esc(n)}</option>`).join('')}</select></label>
      <label>Mês<select id="lv-mes"><option value="">Todos</option>${R.uniq((R.dados.documentos || []).map(d => d.mes).filter(Boolean)).sort().reverse().map(n => `<option value="${R.esc(n)}" ${lf.mes === n ? 'selected' : ''}>${R.esc(R.mesExtenso(n))}</option>`).join('')}</select></label>
      <label>Emitiu<select id="lv-por"><option value="">Todos</option>${R.uniq((R.dados.documentos || []).map(d => d.emitidoPor || d.criadoPor).filter(Boolean)).sort().map(n => `<option ${lf.por === n ? 'selected' : ''}>${R.esc(n)}</option>`).join('')}</select></label>
      <button class="btn peq" id="lv-limpar">Limpar Filtros</button></div><div id="t-livro"></div>`,
    botoes: [{ l: 'Fechar', v: null }],
    aoAbrir: m => {
      const q = m.querySelector('#lv-q'), sf = m.querySelector('#lv-func'), st = m.querySelector('#lv-tipo'), sm = m.querySelector('#lv-mes'), sp = m.querySelector('#lv-por'), limpar = m.querySelector('#lv-limpar');
      // 2.14.3 (106): o livro mostra o que os filtros dizem – funcionário, tipo, mês, quem emitiu e pesquisa livre
      const filtrar = () => {
        lf.q = q.value; lf.func = sf.value; lf.tipo = st.value; lf.mes = sm.value; lf.por = sp.value;
        const t = R.semAcento(lf.q).trim();
        return (R.dados.documentos || []).filter(d => (!lf.func || d.funcionarioNome === lf.func) && (!lf.tipo || d.titulo === lf.tipo) && (!lf.mes || d.mes === lf.mes) && (!lf.por || (d.emitidoPor || d.criadoPor) === lf.por) && (!t || R.semAcento([d.numero, d.titulo, d.funcionarioNome].join(' ')).includes(t)));
      };
      const desenhar = () => R.tabela(m.querySelector('#t-livro'), { linhas: filtrar(), nomeExport: 'Livro de documentos emitidos', ord: 1, dir: -1, cols: [
        { l: 'Nº', k: 'numero', v: d => d.ano + '-' + String(d.seq).padStart(4, '0'), f: d => R.esc(d.numero) + (d.corrigido ? ' <span class="etiqueta">corrigido</span>' : '') },
        { l: 'Data e hora', v: d => d.criadoEm || d.data, f: d => R.fd(d.data) + ' · ' + (d.hora || (d.criadoEm || '').slice(11, 16) || '–') },
        { l: 'Documento', k: 'titulo' }, { l: 'Funcionário', k: 'funcionarioNome' }, { l: 'Emitido por', k: 'criadoPor' },
        { l: 'Última alteração', v: d => d.actualizadoEm, f: d => d.actualizadoEm && d.actualizadoEm !== d.criadoEm ? R.fdh(d.actualizadoEm) + ' · ' + R.esc(d.actualizadoPor || '') : '–' },
        { l: '', exportar: false, f: d => `<span style="white-space:nowrap">${d.html ? `<button class="btn peq" data-lv-ver="${d.id}" title="Ver">${R.ic('eye', 'p')}</button>` : ''}${R.pode('editar') && d.modelo ? `<button class="btn peq" data-lv-cor="${d.id}" title="Corrigir e emitir de novo">${R.ic('pencil', 'p')}</button>` : ''}${(d.versoes || []).length ? `<button class="btn peq" data-lv-hist="${d.id}" title="Versões anteriores">${R.ic('history', 'p')} ${d.versoes.length}</button>` : ''}${podeEl(d) ? `<button class="btn peq perigo" data-lv-el="${d.id}" title="Eliminar">${R.ic('trash-2', 'p')}</button>` : ''}</span>` }] });
      [q, sf, st, sm, sp].forEach(x => x.onchange = () => { desenhar(); });
      q.oninput = () => { desenhar(); };
      limpar.onclick = () => { Object.assign(lf, { q: '', func: '', tipo: '', mes: '', por: '' }); q.value = ''; sf.value = ''; st.value = ''; sm.value = ''; sp.value = ''; desenhar(); };
      m.addEventListener('click', async ev => {
        const b = ev.target.closest('button'); if (!b) return;
        const d = R.porId('documentos', b.dataset.lvVer || b.dataset.lvCor || b.dataset.lvHist || b.dataset.lvEl); if (!d) return;
        if (b.dataset.lvVer) return R.preVisualizar ? R.preVisualizar(d.html, d.titulo + ' – ' + (d.funcionarioNome || '')) : R.imprimir(d.html, d.titulo);
        if (b.dataset.lvCor) { R.fecharModais && R.fecharModais(); const st = R.estado.docs = R.estado.docs || {}; st.modelo = d.modelo; st.func = d.funcionarioId; st.extra = Object.assign({}, d.campos || {}); st.corrigir = d.id; document.querySelectorAll('.fundo-modal').forEach(x => x.remove()); if (location.hash === '#/documentos') R.encaminhar(); else R.irPara('#/documentos'); return; }
        if (b.dataset.lvHist) return R.modal({ titulo: 'Versões de ' + d.numero, largura: 'largo', botoes: [{ l: 'Fechar', v: null }], corpo: `<table class="tab"><thead><tr><th>Versão de</th><th>Por</th><th>Nº</th><th>Data</th><th></th></tr></thead><tbody>${d.versoes.slice().reverse().map((v, i) => `<tr><td>${R.fdh(v.quando)}</td><td>${R.esc(v.por || '')}</td><td>${R.esc((v.doc || {}).numero || '')}</td><td>${R.fd((v.doc || {}).data)}</td><td>${(v.doc || {}).html ? `<button class="btn peq" data-vh="${d.versoes.length - 1 - i}">${R.ic('eye', 'p')} Ver</button>` : ''}</td></tr>`).join('')}</tbody></table>`, aoAbrir: mm => mm.querySelectorAll('[data-vh]').forEach(x => x.onclick = () => { const v = d.versoes[+x.dataset.vh]; R.preVisualizar ? R.preVisualizar(v.doc.html, d.titulo + ' (versão anterior)') : R.imprimir(v.doc.html, d.titulo); }) });
        if (b.dataset.lvEl) { if (!await R.confirmar(`Eliminar o registo do documento n.º ${d.numero} (${d.titulo})? Fica na reciclagem durante 30 dias e na auditoria.`, 'Eliminar documento', 'perigo', 'Eliminar')) return; try { await R.eliminar('documentos', d.id); R.aviso('Documento eliminado (pode repô-lo na Reciclagem durante 30 dias).', 'ok'); desenhar(); } catch (e) { R.erro ? R.erro(e) : R.aviso(e.message, 'erro'); } }
      });
    }
  });
};

/* Escolha de vários funcionários (com pesquisa e filtros) */
R.escolherVarios = async function (titulo) {
  const act = R.ordenarPor(R.dados.funcionarios.filter(R.activo), f => f.nome);
  const ano = new Date().getFullYear();
  return await R.modal({
    titulo, largura: 'largo', corpo: `<div class="barra-filtros"><label style="flex:1">Pesquisa<input id="ev-q" type="search" placeholder="nome, escola, carreira…"></label><label>Filtro<select id="ev-f"><option value="">Todos os activos</option><option value="novos">Ingressados desde ${ano - 1}</option><option value="dir">Direcção e chefia</option></select></label></div>
     <div style="margin:6px 0"><button class="btn peq" id="ev-todos">Marcar Visíveis</button> <button class="btn peq" id="ev-nenhum">Desmarcar</button> <span class="mudo" id="ev-n"></span></div><div id="ev-l" style="max-height:52vh;overflow:auto"></div>`,
    aoAbrir: m => {
      const sel = new Set(); const q = m.querySelector('#ev-q'), fl = m.querySelector('#ev-f'), L = m.querySelector('#ev-l');
      const vis = () => act.filter(f => (!q.value || R.semAcento(f.nome + ' ' + R.local(f) + ' ' + (f.carreira || '')).includes(R.semAcento(q.value))) && (fl.value !== 'novos' || (f.dataIngresso || '') >= (ano - 1) + '-01-01') && (fl.value !== 'dir' || /direct|chefe/i.test(f.funcao || '')));
      const pint = () => { const v = vis(); L.innerHTML = v.slice(0, 400).map(f => `<label style="display:flex;gap:8px;padding:4px;border-bottom:1px solid var(--linha)"><input type="checkbox" data-id="${f.id}" ${sel.has(f.id) ? 'checked' : ''}><span><b>${R.esc(f.nome)}</b> <small class="mudo">${R.esc(f.carreira || '')} · ${R.esc(R.local(f))}</small></span></label>`).join(''); m.querySelector('#ev-n').textContent = sel.size + ' seleccionado(s)'; L.querySelectorAll('[data-id]').forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.id) : sel.delete(c.dataset.id); m.querySelector('#ev-n').textContent = sel.size + ' seleccionado(s)'; }); };
      q.oninput = pint; fl.onchange = pint; m.querySelector('#ev-todos').onclick = () => { vis().forEach(f => sel.add(f.id)); pint(); }; m.querySelector('#ev-nenhum').onclick = () => { sel.clear(); pint(); }; pint(); m._sel = sel;
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Gerar', cls: 'prim', acc: m => Array.from(m._sel) }]
  });
};

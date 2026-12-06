/* SGRH-Marávia 2.6 – Assistente flutuante (canto inferior direito), disponível em todas as páginas.
   Histórico de conversas por utilizador, respostas formatadas, capturas de ecrã anexadas, ligações directas
   às páginas do programa. Autor: Alberto Adélia Manhice. */
'use strict';

/* mapa do programa enviado ao assistente (só menus e funções; nenhum dado pessoal) */
R.FUNCOES_PAGINAS = {
  '#/painel': 'indicadores, alertas e atalhos', '#/funcionarios': 'lista, pesquisa, filtros, novo funcionário; ficha com separadores (dados, carreira, percurso de provimento, tempo de serviço, avaliações, documentos, ficha individual)',
  '#/unidades': 'escolas e sectores, director e adjunto, alunos e turmas por classe, importação Excel, nomes anteriores', '#/mapa': 'mapa do distrito, postos e localidades',
  '#/agenda': 'prazos e alertas', '#/mensagens': 'mensagens privadas cifradas, orientações a todos, quem está ligado',
  '#/movimentos': 'transferências, colocações, nomeações, exonerações e outros actos (um acto actualiza a ficha e gera o documento)', '#/tramitacao': 'expediente e processos em tramitação',
  '#/assiduidade': 'férias, faltas e licenças', '#/processos': 'processos individuais e documentos em falta', '#/prova-vida': 'prova de vida mensal', '#/previdencia': 'Previdência Social (acesso reservado)', '#/formacao': 'formações',
  '#/avaliacao': 'SAD 2026, ficha anual Res. 19/2019, folha antiga de 200 pontos, modelos por ano', '#/carreira': 'progressões e promoções', '#/aposentacoes': 'aposentações e limite de idade',
  '#/relatorios': 'relatórios e estatísticas com gráficos, Word, Excel e PDF', '#/relatorio-rep': 'relatório periódico da Repartição', '#/documentos': 'modelos de documentos (declarações, despachos, guias, certidão de contagem de tempo) com editor e pré-visualização',
  '#/evolucao': 'evolução do efectivo', '#/planificacao': 'planificação de efectivos', '#/previsoes': 'previsões e necessidades', '#/qualidade': 'qualidade dos dados (regras Q-01…)',
  '#/biblioteca': 'leis e documentos, actualizar ficheiros', '#/regras': 'regras e fontes legais usadas nos cálculos', '#/carreiras-historia': 'carreiras antigas e actuais', '#/glossario': 'glossário e ajuda', '#/sugestoes': 'sugestões',
  '#/utilizadores': 'contas e perfis (Administrador máximo)', '#/pedidos-acesso': 'aprovar ou recusar pedidos de acesso', '#/auditoria': 'quem fez o quê, quando e em que computador', '#/importar': 'importar e exportar dados, base completa em .zip', '#/verificar': 'verificar a autenticidade de um documento com código QR (número e código)',
  '#/folhas': 'folhas de salários', '#/copias': 'cópias de segurança e pacote de dados', '#/sincronizacao': 'sincronização com a nuvem, chave de emergência', '#/configuracao': 'configuração, Configurações dos Documentos, instituição'
};
R.mapaPrograma = function () {
  return R.MENU.map(([g, l]) => g + ':\n' + l.filter(i => !i[3] || R.pode(i[3])).map(([h, , t]) => `- ${t} (${h})${R.FUNCOES_PAGINAS[h] ? ': ' + R.FUNCOES_PAGINAS[h] : ''}`).join('\n')).join('\n') +
    '\nNo topo: pesquisa de funcionários, bloquear sessão, tema, mensagens, aniversariantes, prova de vida, alertas; clicar no nome: perfil, palavra-passe, trocar de utilizador, desligar este computador. F1: ajuda da página. Botão «Voltar» e caminho no topo de cada página.';
};

/* Markdown simples e seguro (negrito, itálico, títulos, listas, código, ligações internas e https) */
R.markdown = function (t) {
  const linhas = R.esc(String(t || '')).replace(/\r/g, '').split('\n');
  const inl = s => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/__([^_]+)__/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((#\/[^)\s]*|https:\/\/[^)\s]+)\)/g, (m, x, u) => u.startsWith('#/') ? `<a href="${u}" class="ass-ir">${x} ›</a>` : `<a href="${u}" target="_blank" rel="noopener">${x}</a>`);
  let h = '', lista = null, tab = null;
  const fecharTab = () => { if (!tab) return; const [cab, ...corpo] = tab; h += `<table class="tab-md"><thead><tr>${cab.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${corpo.map(r => `<tr>${cab.map((_, i) => `<td>${inl(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`; tab = null; };
  const fechar = () => { if (lista) { h += `</${lista}>`; lista = null; } fecharTab(); };
  const celulas = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  for (const l of linhas) {
    let m;
    // 2.13 – tabelas escritas com barras (| a | b |) passam a tabelas verdadeiras (também no Word)
    if (/^\s*\|.*\|\s*$/.test(l) || (tab && /\|/.test(l) && l.trim())) {
      if (lista) { h += `</${lista}>`; lista = null; }
      if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l)) continue; // linha separadora |---|---|
      (tab = tab || []).push(celulas(l)); continue;
    }
    fecharTab();
    if ((m = l.match(/^\s*#{1,4}\s+(.*)$/))) { fechar(); h += `<h4>${inl(m[1])}</h4>`; }
    else if ((m = l.match(/^\s*[-*•]\s+(.*)$/))) { if (lista !== 'ul') { fechar(); h += '<ul>'; lista = 'ul'; } h += `<li>${inl(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { if (lista !== 'ol') { fechar(); h += '<ol>'; lista = 'ol'; } h += `<li>${inl(m[1])}</li>`; }
    else if (!l.trim()) { fechar(); }
    else { fechar(); h += `<p>${inl(l)}</p>`; }
  }
  fechar();
  return h;
};

R.assist = { aberto: false, hist: null, imagem: null };
R.montarAssistente = function () {
  if (R.$('#assist-fab')) return;
  const fab = document.createElement('button');
  fab.id = 'assist-fab'; fab.type = 'button'; fab.title = 'Assistente do SGRH (perguntas sobre o programa e as regras de RH)';
  fab.innerHTML = R.ic('assistente') + '<span class="ass-rot">Assistente</span>'; fab.setAttribute('aria-label', 'Assistente');
  const pain = document.createElement('aside');
  pain.id = 'assist-painel'; pain.setAttribute('aria-label', 'Assistente');
  pain.innerHTML = `<header><span class="ass-av">${R.ic('assistente')}</span><div><b>Assistente do SGRH</b><small>Programa e regras de RH · sem dados pessoais</small></div>
      <button type="button" class="btn-icone" id="ass-limpar" title="Nova conversa (apaga o histórico)">${R.ic('trash-2', 'p')}</button><button type="button" class="btn-icone" id="ass-fechar" title="Fechar">${R.ic('x', 'p')}</button></header>
    <div id="ass-fio" class="ass-fio"></div>
    <div id="ass-sugestoes" class="ass-sug"></div>
    <form id="ass-form"><div id="ass-anexo" class="ass-anexo oculto"></div>
      <div class="ass-entrada"><label class="btn-icone" title="Anexar uma captura de ecrã ou um documento (Word, Excel, texto) – também pode colar com Ctrl+V ou arrastar">${R.ic('paperclip', 'p')}<input type="file" id="ass-img" data-sem-previa="1" accept="image/*,.pdf,.docx,.txt,.md,.csv,.xlsx,.xls" hidden></label>
      <textarea id="ass-q" rows="1" placeholder="Escreva a sua pergunta…"></textarea><button class="btn prim" id="ass-env" title="Enviar (Enter)">${R.ic('send', 'p')}</button></div>
      <label class="ass-ctx oculto" id="ass-ctx-l"><input type="checkbox" id="ass-ctx" checked> Usar o documento aberto no editor</label><small class="mudo">As respostas podem conter erros – confirme as normas no Boletim da República.</small></form>`;
  document.body.append(fab, pain);
  fab.onclick = () => R.abrirAssistente();
  pain.querySelector('#ass-fechar').onclick = () => { pain.classList.remove('aberto'); fab.classList.remove('oculto'); R.assist.aberto = false; };
  pain.querySelector('#ass-limpar').onclick = async () => { if (!await R.confirmar('Apagar o histórico das suas conversas com o assistente?', 'Nova conversa', 'perigo', 'Apagar')) return; await R.api('/api/assistente/historico', { method: 'DELETE' }).catch(() => { }); R.assist.hist = []; R.pintarAssistente(); };
  const q = pain.querySelector('#ass-q'), f = pain.querySelector('#ass-form');
  q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(140, q.scrollHeight) + 'px'; });
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
  q.addEventListener('paste', e => { const it = Array.from(e.clipboardData.items || []).find(i => i.type.startsWith('image/')); if (it) { e.preventDefault(); R.anexarImagemAssistente(it.getAsFile()); } });
  // 2.14.1 (pedido 5): um único ícone com o menu «Anexar ficheiro» / «Digitalizar documento»
  const clipe = pain.querySelector('label.btn-icone');
  clipe.addEventListener('click', ev => { ev.preventDefault(); R.menuAnexoAssistente(clipe); });
  pain.querySelector('#ass-img').onchange = e => { const fi = e.target.files[0]; e.target.value = ''; if (fi) R.anexarAssistente(fi); };
  if (R.zonaLargar) R.zonaLargar(pain, fs => R.anexarAssistente(fs[0]), 'Largue aqui a imagem ou o documento');
  pain.addEventListener('click', e => { const a = e.target.closest('a.ass-ir'); if (a && window.innerWidth < 900) { pain.classList.remove('aberto'); fab.classList.remove('oculto'); } const ed0 = e.target.closest('[data-editar]'); if (ed0) { const t = (R.assist.hist[+ed0.dataset.editar] || {}).texto || ''; q.value = t; q.focus(); q.dispatchEvent(new Event('input')); return; } const ins = e.target.closest('[data-inserir]'); if (ins) { const ed = R.editorAberto(); const t = (R.assist.hist[+ins.dataset.inserir] || {}).texto || ''; if (ed) { ed.focus(); document.execCommand('insertHTML', false, R.markdown(t)); R.aviso('Texto inserido no documento.', 'ok'); } return; } const c = e.target.closest('[data-copiar]'); if (c) { const t = (R.assist.hist[+c.dataset.copiar] || {}).texto || ''; navigator.clipboard.writeText(t).then(() => R.aviso('Resposta copiada.', 'ok')).catch(() => { }); } const s = e.target.closest('[data-sug]'); if (s) { q.value = s.dataset.sug; f.requestSubmit(); } });
  f.onsubmit = async e => {    e.preventDefault();
    let p = q.value.trim(); const img = R.assist.imagem; const doc = R.assist.doc;
    if (!p && !img && !doc) return;
    if (!p && doc) p = 'Resume este documento e diz o que é preciso fazer.';
    (R.dados.funcionarios || []).forEach(x => { if (x.nome && x.nome.length > 5 && p.includes(x.nome)) p = p.split(x.nome).join('[funcionário]'); });
    p = p.replace(/\b\d{9,}\b/g, '[número]');
    // 2.7 – texto do documento aberto no editor ou do ficheiro anexado (sem nomes de funcionários)
    const ed = R.editorAberto(); const usarEd = ed && (R.$('#ass-ctx') || {}).checked !== false;
    let contexto = doc ? doc.texto : usarEd ? ed.innerText : ''; const nomeDoc = doc ? 'ficheiro «' + doc.nome + '»' : usarEd ? 'documento aberto no editor' : '';
    (R.dados.funcionarios || []).forEach(x => { if (contexto && x.nome && x.nome.length > 5 && contexto.includes(x.nome)) contexto = contexto.split(x.nome).join('[funcionário]'); });
    contexto = contexto.replace(/\b\d{9,}\b/g, '[número]');
    R.assist.hist.push({ papel: 'eu', texto: p || '(imagem)', imagem: !!img, doc: nomeDoc, quando: R.agoraISO() });
    R.assist.doc = null;
    R.assist.hist.push({ papel: 'assistente', texto: '', aEscrever: true });
    q.value = ''; q.style.height = 'auto'; R.assist.imagem = null; R.mostrarAnexo(); R.pintarAssistente();
    const pagina = ((document.querySelector('#conteudo .cab-pagina h1') || {}).textContent || '') + ' (' + (location.hash || '#/painel').split('?')[0] + ')';
    try {
      const r = await R.api('/api/assistente', { method: 'POST', corpo: { pergunta: p, pagina, mapa: R.mapaPrograma(), imagem: img ? img.dados : '', mime: img ? img.mime : '', contexto, nomeDoc } });
      R.assist.hist[R.assist.hist.length - 1] = { papel: 'assistente', texto: r.resposta || 'Sem resposta.', quando: R.agoraISO() };
    } catch (er) { R.assist.hist[R.assist.hist.length - 1] = { papel: 'assistente', erro: true, texto: 'Não foi possível obter resposta: ' + er.message }; }
    R.pintarAssistente();
  };
};
/* 2.7 – editor de documentos aberto (para o assistente ajudar a redigir) */
R.editorAberto = function () {
  const l = Array.from(document.querySelectorAll('[contenteditable="true"]')).filter(x => x.offsetParent && (x.innerText || '').trim().length > 20 && !x.closest('#assist-painel'));
  return l[l.length - 1] || null;
};
R.anexarAssistente = async function (fi) {
  if (!fi) return;
  if (fi.type.startsWith('image/')) return R.anexarImagemAssistente(fi);
  const ext = R.extensao(fi.name); let texto = '';
  try {
    const buf = await fi.arrayBuffer();
    if (ext === 'docx') { const d = document.createElement('div'); d.innerHTML = await R.docxParaHTML(buf); texto = d.innerText; }
    else if (['xlsx', 'xls'].includes(ext) && window.XLSX) { const wb = XLSX.read(buf, { type: 'array' }); texto = wb.SheetNames.slice(0, 3).map(n => n + ':\n' + XLSX.utils.sheet_to_csv(wb.Sheets[n]).split('\n').slice(0, 80).join('\n')).join('\n\n'); }
    else texto = new TextDecoder().decode(buf);
  } catch (e) { return R.aviso('Não foi possível ler o ficheiro: ' + e.message, 'erro'); }
  R.assist.doc = { nome: fi.name, texto: texto.slice(0, 6000) };
  const a = R.$('#ass-anexo'); a.classList.remove('oculto'); a.innerHTML = `<span class="nm-chip">${R.ic('file-text', 'p')} ${R.esc(fi.name)} <small>${R.num(texto.length)} caracteres</small><button type="button" title="Retirar">×</button></span>`;
  a.querySelector('button').onclick = () => { R.assist.doc = null; a.classList.add('oculto'); a.innerHTML = ''; };
  R.aviso('Documento anexado ao pedido (os nomes dos funcionários são escondidos).');
};
R.anexarImagemAssistente = async function (fi) {
  if (!fi.type.startsWith('image/')) return R.aviso('Só se podem anexar imagens.', 'erro');
  // reduzir a imagem (máximo 1600 px) para viajar depressa
  const url = URL.createObjectURL(fi); const im = new Image();
  await new Promise((ok, mal) => { im.onload = ok; im.onerror = mal; im.src = url; });
  const esc = Math.min(1, 1600 / Math.max(im.width, im.height)); const cv = document.createElement('canvas');
  cv.width = Math.round(im.width * esc); cv.height = Math.round(im.height * esc); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
  URL.revokeObjectURL(url);
  const d = cv.toDataURL('image/jpeg', 0.85);
  R.assist.imagem = { dados: d.split(',')[1], mime: 'image/jpeg', ver: d };
  R.mostrarAnexo();
  R.aviso('Imagem anexada. Confirme que não mostra dados pessoais antes de enviar.');
};
R.mostrarAnexo = function () {
  const a = R.$('#ass-anexo'); if (!a) return;
  const im = R.assist.imagem;
  a.classList.toggle('oculto', !im);
  a.innerHTML = im ? `<img src="${im.ver}" alt="Captura anexada"><button type="button" class="btn-icone" title="Retirar a imagem">${R.ic('x', 'p')}</button>` : '';
  if (im) a.querySelector('button').onclick = () => { R.assist.imagem = null; R.mostrarAnexo(); };
};
R.pintarAssistente = function () {
  const fio = R.$('#ass-fio'); if (!fio) return;
  // 2.14 – C5: data e hora de cada pedido e resposta (hora local, venha a marca em UTC ou local)
  R.horaLocal = R.horaLocal || (q => { if (!q) return ''; if (/Z$|[+-]\d\d:\d\d$/.test(q)) { const d = new Date(q); return isNaN(d) ? '' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } return String(q).slice(11, 16); });
  R.diaLocal = R.diaLocal || (q => { if (!q) return ''; if (/Z$|[+-]\d\d:\d\d$/.test(q)) { const d = new Date(q); return isNaN(d) ? '' : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); } return String(q).slice(0, 10); });
  const h = R.assist.hist || [];
  const nome = ((R.eu && R.eu.nome) || '').split(' ')[0];
  let ultimoDia = '';
  fio.innerHTML = (h.length ? '' : `<div class="ass-ola"><span class="ass-av g">${R.ic('assistente')}</span><p><b>Olá${nome ? ', ' + R.esc(nome) : ''}!</b> Pergunte-me como fazer algo no programa ou sobre as regras de RH. Também pode anexar uma captura de ecrã.</p></div>`) +
    h.map((m, i) => {
      const hora = R.horaLocal(m.quando); const dia = R.diaLocal(m.quando); let sep = ''; const hh = hora ? `<small class="ass-hora" title="${R.esc(R.fd(dia) + ' às ' + hora)}">${hora}</small>` : '';
      if (dia && dia !== ultimoDia) { ultimoDia = dia; sep = `<div class="ass-dia">${dia === R.hoje() ? 'Hoje' : R.fd(dia)}</div>`; }
      if (m.papel === 'eu') return sep + `<div class="ass-msg eu">${m.imagem ? `<small>${R.ic('image', 'p')} captura anexada</small><br>` : ''}${m.doc ? `<small>${R.ic('file-text', 'p')} ${R.esc(m.doc)}</small><br>` : ''}<button type="button" class="ass-editar" data-editar="${i}" title="Editar e voltar a perguntar">${R.ic('pencil', 'p')}</button>${R.esc(m.texto).replace(/\n/g, '<br>')}${hh}</div>`;
      if (m.aEscrever) return sep + '<div class="ass-msg ele"><span class="ass-pontos"><i></i><i></i><i></i></span></div>';
      return sep + `<div class="ass-msg ele ${m.erro ? 'erro' : ''}">${m.erro ? R.esc(m.texto) : R.markdown(m.texto)}${hh}${m.erro ? '' : `<button type="button" class="ass-copiar" data-copiar="${i}" title="Copiar a resposta">${R.ic('copy', 'p')}</button>${R.editorAberto() ? `<button type="button" class="ass-copiar ass-ins" data-inserir="${i}" title="Inserir no documento aberto">${R.ic('file-down', 'p')}</button>` : ''}`}</div>`;
    }).join('');
  fio.scrollTop = fio.scrollHeight;
  const pag = (location.hash || '#/painel').split('?')[0].split('/').slice(0, 2).join('/');
  const sug = { '#/funcionarios': ['Como registo um funcionário novo?', 'Como emito a ficha individual?'], '#/documentos': R.editorAberto() ? ['Melhora a redacção deste documento', 'Escreve a fundamentação legal', 'Verifica se falta alguma informação'] : ['Como emito uma certidão de contagem de tempo?', 'Como guardo em PDF?'], '#/avaliacao': ['Que ficha uso para 2018?', 'Como lanço a avaliação de um docente?'], '#/unidades': ['Como registo o director de uma escola?', 'Como importo alunos e turmas?'] }[pag] || ['Como registo uma nomeação definitiva?', 'Onde vejo quem alterou uma ficha?', 'Como faço uma cópia de segurança?'];
  R.$('#ass-sugestoes').innerHTML = h.length > 2 ? '' : sug.map(s => `<button type="button" data-sug="${R.esc(s)}">${R.esc(s)}</button>`).join('');
};
R.abrirAssistente = async function () {
  R.montarAssistente();
  const pain = R.$('#assist-painel');
  pain.classList.add('aberto'); R.$('#assist-fab').classList.add('oculto'); R.assist.aberto = true;
  R.$('#ass-ctx-l').classList.toggle('oculto', !R.editorAberto());
  if (!R.assist.hist) { R.assist.hist = []; R.pintarAssistente(); try { R.assist.hist = await R.api('/api/assistente/historico') || []; } catch (e) { R.assist.hist = []; } }
  R.pintarAssistente();
  setTimeout(() => R.$('#ass-q').focus(), 50);
};
(function () {
  const ia = R.iniciarApp;
  R.iniciarApp = async function () { await ia.apply(this, arguments); R.assist.hist = null; R.montarAssistente(); };
  // F1 › «Perguntar ao assistente» abre o painel
  const aj = R.ajudaContextual;
  if (aj) R.ajudaContextual = function () { const p = aj(); setTimeout(() => { const rod = document.querySelector('#modais .fundo-modal:last-child .m-rodape'); if (rod && !rod.querySelector('[data-assist]')) { const b = document.createElement('button'); b.className = 'btn'; b.dataset.assist = '1'; b.innerHTML = R.ic('bot', 'p') + ' Perguntar ao assistente'; b.onclick = () => { const x = rod.closest('.fundo-modal'); if (x) x.querySelector('.m-fechar, [data-fechar]') ? x.querySelector('.m-fechar, [data-fechar]').click() : x.remove(); R.abrirAssistente(); }; rod.insertBefore(b, rod.firstChild); } }, 30); return p; };
})();
/* 2.14.1 (pedido 5) – menu único do clipe do assistente: Anexar ficheiro ou Digitalizar documento */
R.menuAnexoAssistente = function (alvo) {
  const antigo = document.getElementById('ass-menu-anexo');
  if (antigo) { antigo.remove(); return; }
  const m = document.createElement('div'); m.id = 'ass-menu-anexo'; m.className = 'menu-pequeno'; m.setAttribute('role', 'menu');
  m.innerHTML = `<button type="button" data-a="ficheiro">${R.ic('paperclip', 'p')} Anexar ficheiro</button><button type="button" data-a="digitalizar">${R.ic('scan-line', 'p')} Digitalizar documento</button>`;
  document.body.appendChild(m);
  const r = alvo.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.max(8, r.top - m.offsetHeight - 6) + 'px';
  const fechar = e => { if (!m.contains(e.target) && !(alvo.contains(e.target))) { m.remove(); document.removeEventListener('pointerdown', fechar, true); } };
  setTimeout(() => document.addEventListener('pointerdown', fechar, true), 0);
  m.querySelector('[data-a="ficheiro"]').onclick = () => { m.remove(); alvo.querySelector('#ass-img').click(); };
  m.querySelector('[data-a="digitalizar"]').onclick = async () => { m.remove(); const f = await R.digitalizar({ nome: 'Digitalizacao' }); if (f) R.anexarAssistente(f); };
};

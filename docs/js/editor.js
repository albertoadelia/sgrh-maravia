/* SGRH-Marávia 2.5 – Editor dos documentos e relatórios: menus (Ficheiro, Editar, Inserir, Formatar, Tabela),
   barra de ferramentas, régua com as margens, contagem de palavras e pré-visualização antes de guardar.
   Feito no próprio programa (sem bibliotecas externas). Autor: Alberto Adélia Manhice. */
'use strict';
R.barraEditor = function (alvo, op = {}) {
  const d = R.docsCfg ? R.docsCfg() : { fonte: 'Times New Roman', tamanho: 12 };
  const ic = n => R.ic(n, 'p');
  const bt = (cmd, conteudo, tit) => `<button type="button" class="be" data-cmd="${cmd}" title="${tit}">${conteudo}</button>`;
  const menus = {
    'Ficheiro': [['previa', 'Pré-visualizar (Word, PDF, imprimir)'], ['imprimir', 'Imprimir…'], ['|'], ['config', 'Configurações dos Documentos']],
    'Editar': [['undo', 'Anular (Ctrl+Z)'], ['redo', 'Refazer (Ctrl+Y)'], ['|'], ['selectAll', 'Seleccionar tudo (Ctrl+A)'], ['localizar', 'Localizar e substituir…'], ['|'], ['removeFormat', 'Limpar a formatação']],
    'Inserir': [['tabela', 'Tabela…'], ['imagem', 'Imagem…'], ['insertHorizontalRule', 'Linha horizontal'], ['quebra', 'Quebra de página'], ['|'], ['data', 'Data de hoje (por extenso)'], ['assinatura', 'Bloco de assinatura'], ['caracter', 'Carácter especial (– « » º ª)…']],
    'Formatar': [['bold', 'Negrito (Ctrl+B)'], ['italic', 'Itálico (Ctrl+I)'], ['underline', 'Sublinhado (Ctrl+U)'], ['strikeThrough', 'Riscado'], ['superscript', 'Expoente'], ['|'], ['h2', 'Título de secção'], ['h3', 'Subtítulo'], ['p', 'Parágrafo normal'], ['|'], ['maiusculas', 'MAIÚSCULAS'], ['titulo', 'Iniciais Maiúsculas'], ['|'], ['justificarTudo', 'Justificar todos os parágrafos'], ['semRecuo', 'Tirar o avanço da primeira linha (todos)'], ['espacos', 'Espaçamento entre linhas…']],
    'Tabela': [['linhaAbaixo', 'Inserir linha abaixo'], ['linhaAcima', 'Inserir linha acima'], ['colunaDir', 'Inserir coluna à direita'], ['|'], ['apagarLinha', 'Apagar a linha'], ['apagarColuna', 'Apagar a coluna'], ['apagarTabela', 'Apagar a tabela'], ['|'], ['larguraTotal', 'Tabela com a largura da página']]
  };
  const html = `<div class="editor-sgrh" data-alvo="${R.esc(typeof alvo === 'string' ? alvo : '')}">
    <div class="ed-menus">${Object.entries(menus).map(([m, l]) => `<div class="ed-menu"><button type="button" class="ed-m">${m}</button><div class="ed-sub">${l.map(x => x[0] === '|' ? '<hr>' : `<button type="button" data-cmd="${x[0]}">${R.esc(x[1])}</button>`).join('')}</div></div>`).join('')}<span style="flex:1"></span><button type="button" class="btn peq prim" data-cmd="previa">${ic('eye')} Pré-visualizar</button></div>
    <div class="barra-editor" role="toolbar" aria-label="Formatação do texto">
      ${bt('undo', ic('undo'), 'Anular (Ctrl+Z)')}${bt('redo', ic('redo'), 'Refazer (Ctrl+Y)')}<span class="sep"></span>
      <select class="be-fonte" title="Tipo de letra"><option value="">${R.esc(d.fonte)}</option>${(R.FONTES_DOCS || ['Times New Roman', 'Calibri', 'Arial']).map(f => `<option>${f}</option>`).join('')}</select>
      <select class="be-tam" title="Tamanho da letra (pt)"><option value="">${String(d.tamanho).replace('.', ',')}</option>${[8, 9, 10, 10.5, 11, 12, 13, 14, 16, 18, 20, 24].map(n => `<option value="${n}">${String(n).replace('.', ',')}</option>`).join('')}</select>
      <select class="be-entre" title="Espaçamento entre linhas"><option value="">↕ ${String(d.entrelinha || 1.5).replace('.', ',')}</option>${[[1, 'Simples'], [1.15, '1,15'], [1.5, '1,5'], [2, 'Duplo']].map(([v, l]) => `<option value="${v}">Entrelinha ${l}</option>`).join('')}</select>
      <select class="be-depois" title="Espaço depois de cada parágrafo"><option value="">¶ ${d.espacoDepois} pt</option>${[0, 3, 6, 8, 10, 12].map(v => `<option value="${v}">Depois: ${v} pt</option>`).join('')}</select>
      <select class="be-margens" title="Margens da página"><option value="">Margens</option>${Object.entries(R.MARGENS_DOCS || {}).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select>
      <span class="seg-orient be-or"><button type="button" data-or="v" title="Orientação vertical" class="${op.paisagem ? '' : 'activo'}">${ic('rectangle-vertical')}</button><button type="button" data-or="h" title="Orientação horizontal" class="${op.paisagem ? 'activo' : ''}">${ic('rectangle-horizontal')}</button></span><span class="sep"></span>
      <select class="be-bloco" title="Estilo do parágrafo"><option value="">Estilo</option><option value="p">Parágrafo</option><option value="h2">Título</option><option value="h3">Subtítulo</option></select><span class="sep"></span>
      ${bt('bold', ic('bold'), 'Negrito (Ctrl+B)')}${bt('italic', ic('italic'), 'Itálico (Ctrl+I)')}${bt('underline', ic('underline'), 'Sublinhado (Ctrl+U)')}
      <label class="be be-cor" title="Cor do texto">A<input type="color" value="#111111"></label><span class="sep"></span>
      ${bt('justifyLeft', ic('align-left'), 'Alinhar à esquerda')}${bt('justifyCenter', ic('align-center'), 'Centrar')}${bt('justifyRight', ic('align-right'), 'Alinhar à direita')}${bt('justifyFull', ic('align-justify'), 'Justificar')}<span class="sep"></span>
      ${bt('insertOrderedList', ic('list-ordered'), 'Lista numerada')}${bt('insertUnorderedList', ic('list'), 'Lista com marcas')}${bt('outdent', '⇤', 'Diminuir avanço')}${bt('indent', '⇥', 'Aumentar avanço')}<span class="sep"></span>
      ${bt('tabela', ic('table'), 'Inserir tabela')}${bt('imagem', ic('image'), 'Inserir imagem')}${bt('quebra', '⤓', 'Quebra de página')}<span class="sep"></span>
      ${bt('removeFormat', '⨯', 'Limpar formatação')}<button type="button" class="be" data-cmd="regua" title="Mostrar ou esconder a régua">${ic('ruler')}</button>
    </div>
    <div class="ed-regua" title="Régua (cm) – as zonas sombreadas são as margens"></div>
  </div>`;
  setTimeout(() => {
    const el = typeof alvo === 'string' ? R.$(alvo) : alvo; if (!el) return;
    const caixa = el.previousElementSibling && el.previousElementSibling.classList.contains('editor-sgrh') ? el.previousElementSibling : document.querySelector('.editor-sgrh');
    if (!caixa) return;
    const barra = caixa.querySelector('.barra-editor');
    // a área de edição imita a folha A4 com a letra, o espaçamento e as margens configurados
    Object.assign(el.style, { fontFamily: `"${d.fonte}", serif`, fontSize: d.tamanho + 'pt', lineHeight: String(d.entrelinha || 1.5), maxWidth: op.paisagem ? '29.7cm' : '21cm', margin: '0 auto', boxSizing: 'border-box', padding: `${d.mSup || 2.5}cm ${d.mDir || 2}cm ${d.mInf || 2.5}cm ${d.mEsq || 3}cm` });
    let sel = null;
    const guardar = () => { const s = window.getSelection(); if (s.rangeCount && el.contains(s.anchorNode)) sel = s.getRangeAt(0).cloneRange(); };
    const repor = () => { el.focus(); if (sel) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(sel); } };
    el.addEventListener('keyup', guardar); el.addEventListener('mouseup', guardar); el.addEventListener('blur', guardar);
    const mudou = () => { el.dispatchEvent(new Event('input')); contar(); };
    const inserirHTML = h => { repor(); document.execCommand('insertHTML', false, h); mudou(); };
    const celula = () => { const s = window.getSelection(); const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); return n && n.closest ? n.closest('td,th') : null; };
    const espaco = async () => { const r = await R.modal({ titulo: 'Espaçamento Entre Linhas', largura: 'estreito', corpo: `<div class="form">${R.form([{ k: 'l', l: 'Entre linhas', t: 'select', op: [['1', 'Simples'], ['1.15', '1,15'], ['1.5', '1,5 linhas'], ['2', 'Duplo']], w: 6 }, { k: 'd', l: 'Espaço depois do parágrafo (pt)', t: 'number', w: 6 }], { l: String(d.entrelinha || 1.5), d: d.espacoDepois || 6 })}</div><p class="mudo">Aplica-se aos parágrafos seleccionados (ou a todos, se nada estiver seleccionado).</p>`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Aplicar', cls: 'prim', acc: m => R.lerForm(m) }] }); if (!r || r === true) return; const ps = sel && !sel.collapsed ? Array.from(el.querySelectorAll('p,li')).filter(p => sel.intersectsNode(p)) : Array.from(el.querySelectorAll('p,li')); ps.forEach(p => { p.style.lineHeight = r.l; p.style.marginBottom = (+r.d || 0) + 'pt'; }); mudou(); };
    const acc = {
      previa: () => R.preVisualizar(el.innerHTML, op.titulo || (document.querySelector('#conteudo .cab-pagina h1') || {}).textContent || 'Documento', { paisagem: caixa.dataset.or === 'h', formatos: ['word', 'pdf', 'imprimir'], aoWord: pais => R._baixarWordDirecto((op.titulo || 'Documento') + ' ' + R.hoje(), el.innerHTML, op.titulo || 'Documento', { paisagem: pais }) }),
      imprimir: () => R.imprimir(el.innerHTML, op.titulo || 'Documento', caixa.dataset.or === 'h'),
      config: () => R.irPara('#/configuracao'),
      localizar: async () => { const r = await R.modal({ titulo: 'Localizar e Substituir', largura: 'estreito', corpo: R.form([{ k: 'a', l: 'Localizar', w: 6 }, { k: 'b', l: 'Substituir por', w: 6 }], {}), botoes: [{ l: 'Cancelar', v: null }, { l: 'Substituir Tudo', cls: 'prim', acc: m => R.lerForm(m) }] }); if (!r || !r.a) return; let n = 0; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const nos = []; while (w.nextNode()) nos.push(w.currentNode); nos.forEach(t => { if (t.nodeValue.includes(r.a)) { n += t.nodeValue.split(r.a).length - 1; t.nodeValue = t.nodeValue.split(r.a).join(r.b || ''); } }); R.aviso(n + ' substituição(ões).'); mudou(); },
      tabela: async () => { const r = await R.modal({ titulo: 'Inserir Tabela', largura: 'estreito', corpo: R.form([{ k: 'l', l: 'Linhas', t: 'number', w: 3 }, { k: 'c', l: 'Colunas', t: 'number', w: 3 }, { k: 'cab', l: 'Primeira linha como cabeçalho', t: 'check', w: 6 }], { l: 3, c: 3, cab: true }), botoes: [{ l: 'Cancelar', v: null }, { l: 'Inserir', cls: 'prim', acc: m => R.lerForm(m) }] }); if (!r || r === true) return; const L = Math.min(60, Math.max(1, +r.l || 3)), C = Math.min(12, Math.max(1, +r.c || 3)); inserirHTML(`<table style="width:100%"><tbody>${Array.from({ length: L }, (_, i) => `<tr>${Array.from({ length: C }, () => i === 0 && r.cab ? '<th>&nbsp;</th>' : '<td>&nbsp;</td>').join('')}</tr>`).join('')}</tbody></table><p><br></p>`); },
      imagem: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { const f = i.files[0]; if (!f) return; try { const b = R.redimensionarImagem ? await R.redimensionarImagem(f, 1200) : f; const fr = new FileReader(); fr.onload = () => inserirHTML(`<img src="${fr.result}" style="max-width:100%;width:300px">`); fr.readAsDataURL(b); } catch (e) { R.erro(e); } }; i.click(); },
      quebra: () => inserirHTML('<div class="quebra"></div><p><br></p>'),
      data: () => inserirHTML(R.esc(((R.cfg.instituicao || {}).local || 'Marávia') + ', ' + R.extenso(R.hoje()))),
      assinatura: () => inserirHTML(`<p style="text-align:center;margin-top:28px">${R.esc((R.cfg.instituicao || {}).cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}</p><p style="text-align:center;margin-top:40px">_________________________________</p><p style="text-align:center">${R.esc((R.cfg.instituicao || {}).chefeRH || '')}</p>`),
      caracter: async () => { const cs = ['–', '«', '»', 'º', 'ª', '§', '€', '°', '±', '×', '÷', '✓', '…', '“', '”']; const r = await R.modal({ titulo: 'Carácter Especial', largura: 'estreito', corpo: `<div style="display:flex;gap:6px;flex-wrap:wrap">${cs.map(c => `<button type="button" class="btn" data-c="${c}" style="font-size:18px;min-width:44px">${c}</button>`).join('')}</div>`, aoAbrir: (m, fechar) => m.querySelectorAll('[data-c]').forEach(b => b.onclick = () => fechar(b.dataset.c)) }); if (typeof r === 'string') inserirHTML(r); },
      maiusculas: () => { repor(); const s = window.getSelection(); if (!s.rangeCount || s.isCollapsed) return; document.execCommand('insertText', false, s.toString().toLocaleUpperCase('pt')); mudou(); },
      titulo: () => { repor(); const s = window.getSelection(); if (!s.rangeCount || s.isCollapsed) return; document.execCommand('insertText', false, R.tituloPag(s.toString().toLocaleLowerCase('pt'))); mudou(); },
      justificarTudo: () => { el.querySelectorAll('p, li, div.par').forEach(p => { if (!p.closest('.cab-doc') && !/center|right/.test(p.style.textAlign)) p.style.textAlign = 'justify'; }); mudou(); },
      semRecuo: () => { el.querySelectorAll('p,div,li').forEach(p => { p.style.textIndent = ''; }); mudou(); },
      espacos: espaco,
      linhaAbaixo: () => { const c = celula(); if (!c) return R.aviso('Ponha o cursor numa célula da tabela.'); const tr = c.parentElement; const n = tr.cloneNode(true); n.querySelectorAll('td,th').forEach(x => { x.innerHTML = '&nbsp;'; }); tr.after(n); mudou(); },
      linhaAcima: () => { const c = celula(); if (!c) return R.aviso('Ponha o cursor numa célula da tabela.'); const tr = c.parentElement; const n = tr.cloneNode(true); n.querySelectorAll('td,th').forEach(x => { x.innerHTML = '&nbsp;'; }); tr.before(n); mudou(); },
      colunaDir: () => { const c = celula(); if (!c) return R.aviso('Ponha o cursor numa célula da tabela.'); const i = c.cellIndex; c.closest('table').querySelectorAll('tr').forEach(tr => { const x = tr.cells[i]; if (x) { const n = document.createElement(x.tagName); n.innerHTML = '&nbsp;'; x.after(n); } }); mudou(); },
      apagarLinha: () => { const c = celula(); if (c) { c.parentElement.remove(); mudou(); } },
      apagarColuna: () => { const c = celula(); if (!c) return; const i = c.cellIndex; c.closest('table').querySelectorAll('tr').forEach(tr => { if (tr.cells[i]) tr.cells[i].remove(); }); mudou(); },
      apagarTabela: () => { const c = celula(); if (c) { c.closest('table').remove(); mudou(); } },
      larguraTotal: () => { const c = celula(); if (c) { c.closest('table').style.width = '100%'; mudou(); } },
      regua: () => { caixa.classList.toggle('sem-regua'); /* 2.16.0 (10.1): as DUAS réguas juntas */ document.querySelectorAll('.ed-regua-v').forEach(v => v.classList.toggle('oculta-regua', caixa.classList.contains('sem-regua'))); try { localStorage.setItem('sgrh-regua', caixa.classList.contains('sem-regua') ? '0' : '1'); } catch (e) { } }
    };
    caixa.querySelectorAll('[data-cmd]').forEach(b => b.onmousedown = e => {
      e.preventDefault(); const c = b.dataset.cmd;
      caixa.querySelectorAll('.ed-menu.aberto').forEach(m => m.classList.remove('aberto'));
      if (acc[c]) return acc[c]();
      repor();
      if (['h2', 'h3', 'p'].includes(c)) document.execCommand('formatBlock', false, c);
      else document.execCommand(c, false, null);
      mudou();
    });
    caixa.querySelectorAll('.ed-m').forEach(m => m.onclick = () => { const p = m.parentElement; const ab = p.classList.contains('aberto'); caixa.querySelectorAll('.ed-menu.aberto').forEach(x => x.classList.remove('aberto')); if (!ab) p.classList.add('aberto'); });
    document.addEventListener('mousedown', e => { if (!e.target.closest('.ed-menu')) caixa.querySelectorAll('.ed-menu.aberto').forEach(x => x.classList.remove('aberto')); });
    const fonte = barra.querySelector('.be-fonte'); fonte.onchange = () => { if (fonte.value) { repor(); document.execCommand('fontName', false, fonte.value); mudou(); } fonte.value = ''; };
    const tam = barra.querySelector('.be-tam'); tam.onchange = () => { if (tam.value) { repor(); document.execCommand('fontSize', false, '7'); el.querySelectorAll('font[size="7"]').forEach(f => { const s = document.createElement('span'); s.style.fontSize = tam.value + 'pt'; s.innerHTML = f.innerHTML; f.replaceWith(s); }); mudou(); } tam.value = ''; };
    const bloco = barra.querySelector('.be-bloco'); bloco.onchange = () => { if (bloco.value) { repor(); document.execCommand('formatBlock', false, bloco.value); mudou(); } bloco.value = ''; };
    const aplicarFolha = () => { const dd = R.docsCfg(); const pais = caixa.dataset.or === 'h'; Object.assign(el.style, { fontFamily: `"${dd.fonte}", serif`, fontSize: dd.tamanho + 'pt', lineHeight: String(dd.entrelinha), maxWidth: pais ? '29.7cm' : '21cm', padding: `${dd.mSup}cm ${dd.mDir}cm ${dd.mInf}cm ${dd.mEsq}cm` }); el.querySelectorAll('p').forEach(p => { if (!p.style.marginBottom) p.style.setProperty('--depois', dd.espacoDepois + 'pt'); }); el.style.setProperty('--depois', dd.espacoDepois + 'pt'); pintarRegua(); contar(); };
    caixa.dataset.or = op.paisagem ? 'h' : 'v';
    const sessao = (k, v) => { R._docsSessao = Object.assign({}, R._docsSessao || {}, k); aplicarFolha(); R.aviso(v + ' – vale para os documentos desta sessão (para mudar sempre: Ficheiro › Configurações dos Documentos).'); };
    const ent = barra.querySelector('.be-entre'); ent.onchange = () => { if (ent.value) sessao({ entrelinha: +ent.value }, 'Entrelinha ' + ent.value.replace('.', ',')); ent.value = ''; };
    const dep = barra.querySelector('.be-depois'); dep.onchange = () => { if (dep.value !== '') sessao({ espacoDepois: +dep.value }, 'Espaço depois do parágrafo ' + dep.value + ' pt'); dep.value = ''; };
    const mg = barra.querySelector('.be-margens'); mg.onchange = () => { const v = (R.MARGENS_DOCS || {})[mg.value]; if (v) sessao({ mSup: v[1], mInf: v[2], mEsq: v[3], mDir: v[4] }, 'Margens: ' + v[0]); mg.value = ''; };
    barra.querySelectorAll('.be-or [data-or]').forEach(b => b.onmousedown = e => { e.preventDefault(); caixa.dataset.or = b.dataset.or; barra.querySelectorAll('.be-or [data-or]').forEach(x => x.classList.toggle('activo', x === b)); op.paisagem = b.dataset.or === 'h'; aplicarFolha(); });
    const cor = barra.querySelector('.be-cor input'); cor.onchange = () => { repor(); document.execCommand('foreColor', false, cor.value); mudou(); };
    // régua com as margens das Configurações dos Documentos
    const regua = caixa.querySelector('.ed-regua');
    // régua vertical: o papel fica dentro de um invólucro com a régua à esquerda
    let env = el.parentElement && el.parentElement.classList.contains('ed-folha-env') ? el.parentElement : null;
    if (!env) { env = document.createElement('div'); env.className = 'ed-folha-env'; el.before(env); env.appendChild(el); }
    let rv = env.querySelector('.ed-regua-v'); if (!rv) { rv = document.createElement('div'); rv.className = 'ed-regua-v'; rv.title = 'Régua vertical (cm)'; env.insertBefore(rv, el); }
    const pintarRegua = () => {
      const dd = R.docsCfg ? R.docsCfg() : { mEsq: 2.5, mDir: 2.5, mSup: 2.5, mInf: 2.5 }; const pais = caixa.dataset.or === 'h'; const larg = pais ? 29.7 : 21;
      regua.innerHTML = `<div class="rg-folha" style="max-width:${pais ? '29.7cm' : '21cm'}">${Array.from({ length: Math.floor(larg) + 1 }, (_, i) => `<span class="rg-cm" style="left:${i / larg * 100}%">${i && i < larg ? i : ''}</span>`).join('')}<span class="rg-mg" style="left:0;width:${dd.mEsq / larg * 100}%"></span><span class="rg-mg" style="right:0;width:${dd.mDir / larg * 100}%"></span></div>`;
      const alt = Math.max(29.7, el.offsetHeight / 37.795);
      rv.innerHTML = `<span class="rg-mg-v" style="top:0;height:${dd.mSup}cm"></span>` + Array.from({ length: Math.floor(alt) }, (_, i) => i ? `<span class="rg-cm-v" style="top:${i}cm">${((i - 1) % 29) + 1}</span>` : '').join('');
      rv.style.height = el.offsetHeight + 'px';
    };
    if (window.ResizeObserver) new ResizeObserver(() => pintarRegua()).observe(el);
    pintarRegua();
    try { if (localStorage.getItem('sgrh-regua') === '0') { caixa.classList.add('sem-regua'); setTimeout(() => document.querySelectorAll('.ed-regua-v').forEach(v => v.classList.add('oculta-regua')), 0); } } catch (e) { }
    // contagem de palavras
    const fora = el.parentElement && el.parentElement.classList.contains('ed-folha-env') ? el.parentElement : el;
    let rod = fora.nextElementSibling && fora.nextElementSibling.classList.contains('ed-estado') ? fora.nextElementSibling : null;
    if (!rod) { rod = document.createElement('div'); rod.className = 'ed-estado'; fora.after(rod); }
    const contar = () => { const t = (el.innerText || '').trim(); const n = t ? t.split(/\s+/).length : 0; rod.textContent = `${n} palavra(s) · ${t.length} caracteres · ${R.esc(d.fonte)} ${String(d.tamanho).replace('.', ',')} pt`; };
    el.addEventListener('input', contar); contar();
    el.addEventListener('keydown', e => { if (e.key === 'Tab' && celula()) { e.preventDefault(); const c = celula(); const cs = Array.from(c.closest('table').querySelectorAll('td,th')); const i = cs.indexOf(c); const n = cs[i + (e.shiftKey ? -1 : 1)]; if (n) { const r = document.createRange(); r.selectNodeContents(n); r.collapse(true); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } } });
  }, 0);
  return html;
};

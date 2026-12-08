/* SGRH-Marávia 2.12 – menu do utilizador, tema que acompanha o utilizador, instalar no telemóvel,
   visualizador próprio e outros ajustes transversais (carregado no fim).
   Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  const web = () => !!window.SGRH_WEB;
  const telemovel = () => window.matchMedia && matchMedia('(max-width:760px)').matches;

  /* ---------- tema: segue o utilizador em todos os aparelhos, salvo se escolher um tema só deste aparelho ---------- */
  const TEMA_AP = 'sgrh-tema-aparelho';
  R.temaDoAparelho = () => { try { return localStorage.getItem(TEMA_AP) || ''; } catch (e) { return ''; } };
  R.aplicarTemaDoUtilizador = function () {
    if (!R.eu) return;
    const t = R.temaDoAparelho() || R.eu.tema || ((R.eu.prefs || {}).tema) || '';
    if (t && t !== R.temaActual) R.aplicarTema(t);
  };
  const guardarTema = async (t, soAparelho, origem) => {
    // 2.14.2 (98): troca animada quando vem de um botão; instantânea nas trocas internas
    origem ? R.trocarTema(t, origem) : R.aplicarTema(t);
    if (soAparelho) { try { localStorage.setItem(TEMA_AP, t); } catch (e) { } return; }
    try { localStorage.removeItem(TEMA_AP); } catch (e) { }
    if (R.eu) {
      R.eu.tema = t; R.eu.prefs = Object.assign({}, R.eu.prefs, { tema: t });
      R.api('/api/eu', { method: 'POST', corpo: { tema: t } }).catch(() => { });
      R.api('/api/eu/preferencias', { method: 'POST', corpo: { tema: t } }).catch(() => { });
    }
  };

  /* ---------- instalar como aplicação (telemóvel e computador) ---------- */
  let pedidoInstalar = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; });
  const instalada = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  R.instalarAplicacao = async function () {
    if (pedidoInstalar) { pedidoInstalar.prompt(); const r = await pedidoInstalar.userChoice.catch(() => null); pedidoInstalar = null; if (r && r.outcome === 'accepted') R.aviso('O SGRH-Marávia foi instalado: abra-o pelo ícone no ecrã principal.', 'ok'); return; }
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    R.modal({
      titulo: 'Instalar o SGRH-Marávia', largura: 'estreito', fecharFora: true, botoes: [{ l: 'Fechar', v: null }],
      corpo: `<ol style="line-height:1.7;margin:0;padding-left:20px">${ios
        ? '<li>Abra este endereço no <b>Safari</b>.</li><li>Toque em <b>Partilhar</b> (quadrado com seta).</li><li>Escolha <b>«Adicionar ao ecrã principal»</b>.</li>'
        : '<li>Abra este endereço no <b>Chrome</b> (ou no Edge).</li><li>Toque no menu <b>⋮</b> no canto superior direito.</li><li>Escolha <b>«Instalar aplicação»</b> ou <b>«Adicionar ao ecrã principal»</b>.</li>'}<li>O ícone do SGRH-Marávia fica no ecrã; abre sem a barra do navegador e actualiza-se sozinho.</li></ol>`
    });
  };

  /* ---------- menu do utilizador (painel ao lado da fotografia) ---------- */
  const fecharMenuUt = () => { const m = document.getElementById('menu-ut'); if (m) { m.classList.remove('aberto'); setTimeout(() => m.remove(), 180); } document.removeEventListener('pointerdown', foraMenuUt, true); };
  const foraMenuUt = e => { if (!e.target.closest('#menu-ut') && !e.target.closest('#utilizador')) fecharMenuUt(); };
  const itemMU = (a, ic, l, extra = '') => `<button type="button" class="mu-item" data-a="${a}">${R.ic(ic, 'p')}<span>${l}</span>${extra}</button>`;
  R.menuUtilizador = function () {
    if (document.getElementById('menu-ut')) return fecharMenuUt();
    const eu = R.eu || {}; const t = R.temaActual || 'auto'; const soAqui = !!R.temaDoAparelho();
    const temas = [['fluent-claro', 'Claro', 'sun'], ['fluent-escuro', 'Escuro', 'moon'], ['auto', 'Automático', 'monitor']];
    const m = document.createElement('div'); m.id = 'menu-ut'; m.setAttribute('role', 'menu');
    /* 2.14.9/2.15.1 (1.2): funções pessoais DENTRO de «O Meu Perfil»; aparência DENTRO de
       «Preferências» (tema, leitura, sons); «O Que Há de Novo», «Visita Guiada», «Guião» e «Instalar»
       no primeiro nível, antes da Auditoria (pedido da Repartição). No primeiro nível
       ficam só os dois grupos, a Auditoria (quem a vê), «Sobre», Bloquear e a saída. */
    const grupo = (id, ic, l, sub, conteudo) => `<details class="mu-grupo" id="mu-g-${id}"><summary class="mu-item">${R.ic(ic, 'p')}<span>${l}<small class="mu-sub">${sub}</small></span>${R.ic('chevron-down', 'p mu-seta')}</summary><div class="mu-dentro">${conteudo}</div></details>`;
    m.innerHTML = `<div class="mu-cab">${R.fotoUtilizador ? R.fotoUtilizador(eu, 48) : ''}<div><b>${R.esc(eu.nome || eu.utilizador || '')}</b><small>${R.esc(eu.utilizador || '')} · ${R.esc(eu.perfil || '')}</small></div></div>
      <div class="mu-sec">
        ${grupo('perfil', 'user', 'O Meu Perfil', 'Dados, Fotografia e Palavra-passe', itemMU('perfil', 'id-card', 'Os Meus Dados e Fotografia') + itemMU('senha', 'key-round', 'Alterar a Palavra-passe'))}
        ${grupo('prefs', 'settings', 'Preferências', 'Tema, Leitura e Sons', `<small class="mu-tit">Tema</small><div class="mu-temas">${temas.map(([k, l, ic]) => `<button type="button" class="mu-tema${t === k ? ' activo' : ''}" data-tema="${k}">${R.ic(ic, 'p')}${l}</button>`).join('')}<button type="button" class="mu-tema" data-a="temas">${R.ic('palette', 'p')}Outros</button></div>
          <div class="mu-onde"><label class="mu-check"><input type="radio" name="mu-onde" value="conta" ${soAqui ? '' : 'checked'}> Tema predefinido da minha conta (todos os aparelhos)</label><label class="mu-check"><input type="radio" name="mu-onde" value="aqui" id="mu-so-aqui" ${soAqui ? 'checked' : ''}> Tema diferente só neste aparelho</label></div>
          ${itemMU('prefs', 'settings', 'Todas as Preferências')}${itemMU('acess', 'type', 'Leitura e Acessibilidade')}${itemMU('som', 'bell-ring', 'Som das Notificações')}`)}
      </div>
      <div class="mu-sec">${itemMU('novidades', 'sparkles', 'O Que Há de Novo')}${itemMU('visita', 'compass', 'Visita Guiada')}${itemMU('guia', 'book-open', 'Guião do Utilizador')}${itemMU('instalar', 'smartphone', 'Instalar no Telemóvel ou Computador')}</div>
      <div class="mu-sec">${R.pode('editar') ? itemMU('auditoria', 'activity', 'Auditoria') : ''}${itemMU('sobre', 'info', 'Sobre o SGRH-Marávia')}</div>
      <div class="mu-sec">${itemMU('bloquear', 'lock-keyhole', 'Bloquear', '<kbd>Ctrl+L</kbd>')}${itemMU('sair', 'log-out', web() ? 'Terminar a Sessão' : 'Trocar de Utilizador')}${!web() && R.desligarComputador ? itemMU('desligar', 'unplug', 'Desligar Este Computador') : ''}${!web() && (R.pode('admin') || !(R.estadoServidor || {}).modoRede) ? itemMU('encerrar', 'power', 'Encerrar o Programa') : ''}</div>`;
    // abre um grupo de cada vez (lembra o último aberto nesta sessão)
    m.querySelectorAll('details.mu-grupo').forEach(d => d.addEventListener('toggle', () => { if (d.open) { m.querySelectorAll('details.mu-grupo').forEach(x => { if (x !== d) x.open = false; }); try { sessionStorage.setItem('sgrh-mu-grupo', d.id); } catch (e) { } } }));
    try { const g = sessionStorage.getItem('sgrh-mu-grupo'); if (g && m.querySelector('#' + g)) m.querySelector('#' + g).open = true; } catch (e) { }
    document.body.appendChild(m); R.iconizar && R.iconizar(m);
    requestAnimationFrame(() => m.classList.add('aberto'));
    setTimeout(() => document.addEventListener('pointerdown', foraMenuUt, true), 0);
    m.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { m.querySelectorAll('[data-tema]').forEach(x => x.classList.remove('activo')); b.classList.add('activo'); guardarTema(b.dataset.tema, m.querySelector('#mu-so-aqui').checked, b); });
    m.querySelectorAll('[name="mu-onde"]').forEach(x => x.onchange = () => { if (m.querySelector('#mu-so-aqui').checked) { try { localStorage.setItem(TEMA_AP, R.temaActual || 'auto'); } catch (er) { } R.aviso('Este aparelho passa a usar o seu próprio tema.', 'ok'); } else { guardarTema(R.temaActual || 'auto', false); R.aviso('O tema fica predefinido na sua conta, em todos os aparelhos.', 'ok'); } });
    m.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a; fecharMenuUt();
      if (a === 'temas') return R.escolherTema();
      if (a === 'perfil') return R.meuPerfil();
      if (a === 'prefs') return R.preferencias();
      if (a === 'senha') return R.mudarSenha();
      if (a === 'acess') return R.opcoesAcessibilidade();
      if (a === 'som') return R.escolherSom();
      if (a === 'novidades') return R.mostrarNovidades();
      if (a === 'visita') return R.visitaGuiada();
      if (a === 'guia') return R.irPara ? R.irPara('#/guia') : (location.hash = '#/guia');
      if (a === 'auditoria') return R.irPara ? R.irPara('#/auditoria') : (location.hash = '#/auditoria'); // 2.14.7: atalho no telemóvel, onde o menu lateral fica na gaveta
      if (a === 'sobre') return R.sobreMaravia();
      if (a === 'instalar') return R.instalarAplicacao();
      if (a === 'bloquear') return R.bloquear('Bloqueada pelo utilizador');
      if (a === 'desligar') return R.desligarComputador();
      if (a === 'sair') { let emp = false; try { emp = sessionStorage.getItem('sgrh-emprestado') === '1'; } catch (e) { } if (emp && await R.confirmar('Este computador não é seu. Quer enviar o que falta e apagar daqui os dados (acesso temporário)?', 'Computador emprestado', 'perigo', 'Sim, desligar')) return R.desligarComputador(); await R.api('/api/sair', { method: 'POST' }); R.eu = null; R.mostrarEntrada(); return; }
      if (a === 'encerrar') { if (await R.confirmar('Encerrar o SGRH-Marávia? Os dados já estão gravados.')) { await R.api('/api/encerrar', { method: 'POST' }).catch(() => { }); document.body.innerHTML = '<div class="arranque"><h2>O SGRH-Marávia foi encerrado.</h2><p>Pode fechar esta janela.</p></div>'; setTimeout(() => window.close(), 800); } }
    });
  };
  // o clique na fotografia/nome abre o menu novo (substitui a janela «Sessão»)
  document.addEventListener('click', e => { const u = e.target.closest && e.target.closest('#utilizador'); if (!u) return; e.stopImmediatePropagation(); e.preventDefault(); R.menuUtilizador(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenuUt(); });

  /* ---------- depois de entrar: tema do utilizador ---------- */
  const dep = R.depoisDeEntrar;
  R.depoisDeEntrar = function () { try { R.aplicarTemaDoUtilizador(); } catch (e) { } return dep ? dep.apply(this, arguments) : undefined; };
  // também ao recarregar a página (a sessão continua): o tema da conta ganha ao «Automático» do arranque
  const ini = R.iniciarApp;
  R.iniciarApp = async function () { const r = await ini.apply(this, arguments); try { R.aplicarTemaDoUtilizador(); } catch (e) { } return r; };
  // ao sincronizar, se a conta mudou de tema noutro aparelho, aplica-o aqui
  setInterval(async () => { if (!R.eu || R.temaDoAparelho() || document.hidden) return; try { const st = await R.api('/api/estado'); if (st && st.eu && st.eu.tema && st.eu.tema !== R.eu.tema) { R.eu.tema = st.eu.tema; R.aplicarTemaDoUtilizador(); } } catch (e) { } }, 60000);
  // o emblema leva sempre ao Painel (também no programa do computador)
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('.marca-topo'); if (!a) return; e.preventDefault(); const app = document.getElementById('app'); app && app.classList.remove('menu-aberto'); if (location.hash === '#/painel') R.encaminhar && R.encaminhar(); else location.hash = '#/painel'; }, true);
})();

/* ---------- visualizador próprio: PDF desenhado dentro do programa (também no telemóvel), imagens com zoom,
   Word, Excel e texto; «Guardar uma Cópia», «Imprimir» e «Fechar» sempre à vista ---------- */
(function () {
  const IMG = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];
  const transferir = (href, nome) => { const a = document.createElement('a'); a.href = href; a.download = nome || ''; document.body.appendChild(a); a.click(); a.remove(); };
  R.verFicheiro = async function (url, nome, tipo) {
    const ext = R.extensao(nome) || R.extensao(url.split('?')[0]);
    const img = /^image\//.test(tipo || '') || IMG.includes(ext);
    const pdf = ext === 'pdf' || /pdf/.test(tipo || '');
    let fonte = url, baixar = url + (url.includes('?') ? '&' : '?') + 'baixar=1', erro = '';
    if (window.SGRH_FICHEIRO) { try { const f = await window.SGRH_FICHEIRO(url); if (f) { fonte = f.url; baixar = f.url; } } catch (e) { erro = e.message; } }
    document.querySelectorAll('.vis2').forEach(x => x.remove());
    const v = document.createElement('div'); v.className = 'vis2'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', nome || 'Ficheiro');
    v.innerHTML = `<div class="vis2-barra">
        <span class="vis2-ic">${R.ic(pdf ? 'file-text' : img ? 'image' : 'file', 'p')}</span><b class="vis2-nome" title="${R.esc(nome || '')}">${R.esc(nome || 'Ficheiro')}</b>
        <span class="vis2-pag mudo" id="vis2-pag"></span>
        <span class="vis2-gr"><button type="button" class="vis2-b" data-z="-" title="Diminuir">${R.ic('zoom-out', 'p')}</button><button type="button" class="vis2-b" data-z="0" title="Ajustar à largura"><span id="vis2-z">100%</span></button><button type="button" class="vis2-b" data-z="+" title="Aumentar">${R.ic('zoom-in', 'p')}</button></span>
        <button type="button" class="vis2-b" data-a="imprimir" title="Imprimir">${R.ic('printer', 'p')}<span>Imprimir</span></button>
        <button type="button" class="vis2-b prim" data-a="baixar" title="Guardar uma cópia">${R.ic('download', 'p')}<span>Guardar uma Cópia</span></button>
        <button type="button" class="vis2-b fechar" data-a="fechar" title="Fechar (Esc)">${R.ic('x', 'p')}</button></div>
      <div class="vis2-area" id="vis2-area"><div class="vis2-esp">${R.ic('loader', 'roda')} A abrir…</div></div>`;
    document.body.appendChild(v); R.iconizar && R.iconizar(v); requestAnimationFrame(() => v.classList.add('aberto'));
    const area = v.querySelector('#vis2-area'); let zoom = 1, redesenhar = null, ajustar = null; // 2.20.0: «ajustar» = caber na largura (Word e Excel)
    const fechar = () => { v.classList.remove('aberto'); document.removeEventListener('keydown', tecla, true); setTimeout(() => v.remove(), 200); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) { e.preventDefault(); mudarZoom('+'); } if ((e.ctrlKey || e.metaKey) && e.key === '-') { e.preventDefault(); mudarZoom('-'); } };
    document.addEventListener('keydown', tecla, true);
    const mudarZoom = d => { zoom = d === '0' ? (ajustar ? ajustar() : 1) : Math.min(4, Math.max(0.4, zoom * (d === '+' ? 1.2 : 1 / 1.2))); v.querySelector('#vis2-z').textContent = Math.round(zoom * 100) + '%'; redesenhar && redesenhar(); };
    v.querySelectorAll('[data-z]').forEach(b => b.onclick = () => mudarZoom(b.dataset.z));
    v.querySelector('[data-a="fechar"]').onclick = fechar;
    v.querySelector('[data-a="baixar"]').onclick = () => transferir(baixar, nome);
    v.querySelector('[data-a="imprimir"]').onclick = () => {
      if (img || pdf) { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f); const d = f.contentDocument; d.open(); d.write(`<html><head><style>@page{margin:12mm}body{margin:0}img{width:100%;page-break-after:always}</style></head><body>${Array.from(area.querySelectorAll('canvas,img')).map(c => `<img src="${c.tagName === 'CANVAS' ? c.toDataURL('image/png') : c.src}">`).join('')}</body></html>`); d.close(); setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 4000); }, 400); }
      else { const w = area.querySelector('.vis2-docx,.vis-doc,.vis-tab,pre'); if (w && R.imprimir) R.imprimir(w.outerHTML, nome || 'Documento'); }
    };
    v.addEventListener('click', e => { if (e.target === v) fechar(); });
    try {
      if (erro) throw new Error(erro);
      if (img) {
        area.innerHTML = `<div class="vis2-img"><img src="${R.esc(fonte)}" alt="${R.esc(nome || '')}"></div>`;
        const im = area.querySelector('img'); redesenhar = () => { im.style.width = (zoom * 100) + '%'; im.style.maxWidth = zoom === 1 ? '100%' : 'none'; };
      } else if (pdf) {
        await (R.carregarPdfJs ? R.carregarPdfJs() : Promise.resolve());
        if (!window.pdfjsLib) throw new Error('Não foi possível carregar o leitor de PDF.');
        const r = await fetch(fonte); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'Não foi possível abrir o ficheiro.');
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await r.arrayBuffer()) }).promise;
        area.innerHTML = `<div class="vis2-pdf">${Array.from({ length: doc.numPages }, (_, i) => `<div class="vis2-folha" data-p="${i + 1}"><canvas></canvas></div>`).join('')}</div>`;
        const folhas = Array.from(area.querySelectorAll('.vis2-folha')); const feitas = new Map();
        const pag1 = await doc.getPage(1); const vp1 = pag1.getViewport({ scale: 1 });
        const larguraBase = () => Math.min(area.clientWidth - 24, 900);
        folhas.forEach(f => { f.style.aspectRatio = vp1.width + '/' + vp1.height; });
        const desenhar = async f => {
          const n = +f.dataset.p, alvo = larguraBase() * zoom; if (feitas.get(n) === alvo) return; feitas.set(n, alvo);
          const pag = await doc.getPage(n); const vp0 = pag.getViewport({ scale: 1 }); const esc = alvo / vp0.width; const dpr = Math.min(2.5, window.devicePixelRatio || 1);
          const vp = pag.getViewport({ scale: esc * dpr }); const c = f.querySelector('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = alvo + 'px';
          f.style.width = alvo + 'px'; f.style.aspectRatio = vp0.width + '/' + vp0.height;
          await pag.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        };
        const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) desenhar(e.target); }), { root: area, rootMargin: '600px 0px' });
        folhas.forEach(f => { f.style.width = larguraBase() + 'px'; obs.observe(f); });
        const pg = v.querySelector('#vis2-pag'); const marcarPag = () => { const m = area.scrollTop + area.clientHeight / 3; let n = 1; folhas.forEach(f => { if (f.offsetTop <= m) n = +f.dataset.p; }); pg.textContent = `Página ${n} de ${doc.numPages}`; };
        area.addEventListener('scroll', marcarPag, { passive: true }); marcarPag();
        redesenhar = () => { feitas.clear(); folhas.forEach(f => { f.style.width = larguraBase() * zoom + 'px'; }); folhas.filter(f => { const r = f.getBoundingClientRect(), a = area.getBoundingClientRect(); return r.bottom > a.top - 600 && r.top < a.bottom + 600; }).forEach(desenhar); };
        // gesto de afastar/aproximar com dois dedos (telemóvel)
        let d0 = 0, z0 = 1; area.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); z0 = zoom; } }, { passive: true });
        area.addEventListener('touchend', e => { if (d0 && e.touches.length < 2) { d0 = 0; v.querySelector('#vis2-z').textContent = Math.round(zoom * 100) + '%'; redesenhar(); } });
        area.addEventListener('touchmove', e => { if (d0 && e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); zoom = Math.min(4, Math.max(0.5, z0 * d / d0)); } }, { passive: true });
      } else {
        v.querySelector('.vis2-gr').style.visibility = 'hidden';
        const r = await fetch(fonte); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'Não foi possível abrir o ficheiro.');
        const buf = await r.arrayBuffer();
        if (ext === 'docx' && window.docx && window.docx.renderAsync) {
          // 2.18.0: pré-visualização fiel do Word (docx-preview): tabelas, cabeçalhos, imagens, numeração e páginas
          area.innerHTML = '<div class="vis2-docx"></div>';
          try { await window.docx.renderAsync(buf, area.querySelector('.vis2-docx'), null, { className: 'docxp', inWrapper: true, ignoreWidth: false, ignoreHeight: false, breakPages: true, renderHeaders: true, renderFooters: true, renderFootnotes: true, useBase64URL: true, experimental: true });
            const pg = v.querySelector('#vis2-pag'); const n = area.querySelectorAll('section.docxp').length; if (pg && n) pg.textContent = n + (n === 1 ? ' página' : ' páginas');
            // 2.20.0 (5.3): folhas largas (ex.: SIGEDAP de Chefia, em paisagem) cabem: zoom e «ajustar à largura»
            const dv = area.querySelector('.vis2-docx'); v.querySelector('.vis2-gr').style.visibility = '';
            const largMax = () => Math.max(0, ...Array.from(dv.querySelectorAll('section.docxp')).map(x => x.offsetWidth));
            redesenhar = () => { dv.style.zoom = zoom; };
            ajustar = () => { const lm = largMax(); return lm > 0 ? Math.min(1, (area.clientWidth - 28) / lm) : 1; };
            if (largMax() > area.clientWidth - 28) mudarZoom('0');
          } catch (e2) { area.innerHTML = `<div class="vis2-papel"><div class="vis-doc">${await R.docxParaHTML(buf)}</div></div>`; }
        } else if (ext === 'docx') area.innerHTML = `<div class="vis2-papel"><div class="vis-doc">${await R.docxParaHTML(buf)}</div></div>`;
        else if (ext === 'doc') {
          // 2.18.0: Word antigo (.doc) – no programa, o Word instalado converte-o para PDF em segundo plano;
          // sem Word (ou na Web) mostra-se o texto extraído do ficheiro
          if (!window.SGRH_WEB) {
            try {
              const rp = await fetch('/api/doc-para-pdf', { method: 'POST', headers: { 'Content-Type': 'application/msword' }, body: buf });
              if (rp.ok) { const u = URL.createObjectURL(await rp.blob()); setTimeout(() => URL.revokeObjectURL(u), 15 * 60 * 1000); fechar(); return R.verFicheiro(u, (nome || 'documento.doc').replace(/\.doc$/i, '') + ' (Word antigo).pdf', 'application/pdf'); }
            } catch (e3) { }
          }
          const txt = R.textoDeDoc(buf);
          area.innerHTML = `<div class="vis2-papel"><div class="caixa-info">${R.ic('info', 'p')} Documento do Word antigo (.doc): aqui vê-se só o texto${window.SGRH_WEB ? '' : ' (o Word não está instalado neste computador)'}. Para o ver com a formatação, use «Guardar uma Cópia».</div><pre class="vis-txt">${R.esc(txt || '(não foi possível extrair texto deste documento)')}</pre></div>`;
        }
        else if (['xlsx', 'xls', 'ods', 'csv'].includes(ext) && window.XLSX) {
          const wb = XLSX.read(buf, { type: 'array' });
          area.classList.add('com-xls'); v.querySelector('.vis2-gr').style.visibility = ''; // 2.20.0 (5.4): rolagem horizontal à vista e separadores das folhas em baixo
          area.innerHTML = `<div class="vis2-xls"><div class="vis-tab" tabindex="0"></div><div class="vis-abas xls-abas" role="tablist" aria-label="Folhas">${wb.SheetNames.map((n, i) => `<button type="button" role="tab" class="xls-aba ${i ? '' : 'prim'}" data-aba="${i}" aria-selected="${!i}">${R.ic('table', 'p')} ${R.esc(n)}</button>`).join('')}<span class="xls-info mudo" id="xls-info"></span></div></div>`;
          redesenhar = () => { const t = area.querySelector('.vis-tab table'); if (t) t.style.zoom = zoom; };
          const mostrar = i => { area.querySelector('.vis-tab').innerHTML = R.sanitizarHTML(XLSX.utils.sheet_to_html(wb.Sheets[wb.SheetNames[i]], { editable: false })).replace(/<table/, '<table class="simples"'); area.querySelectorAll('[data-aba]').forEach(b => { b.classList.toggle('prim', +b.dataset.aba === i); b.setAttribute('aria-selected', +b.dataset.aba === i); }); const rf = wb.Sheets[wb.SheetNames[i]]['!ref']; const inf = area.querySelector('#xls-info'); if (inf) inf.textContent = rf ? 'Células ' + rf : ''; redesenhar && redesenhar(); area.querySelector('.vis-tab').scrollTo(0, 0); }; // 2.14.5 (auditoria B): HTML da biblioteca externa passa sempre pela sanitização central
          area.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => mostrar(+b.dataset.aba)); mostrar(0);
        } else if (['txt', 'md', 'json', 'log', 'xml'].includes(ext) || /^text\/plain/.test(tipo || '')) area.innerHTML = `<div class="vis2-papel"><pre class="vis-txt">${R.esc(new TextDecoder().decode(buf).slice(0, 400000))}</pre></div>`;
        else area.innerHTML = `<div class="vis2-esp">${R.ic('file', 'g')}<p>Este tipo de ficheiro (.${R.esc(ext || '?')}) não tem pré-visualização.<br>Use «Guardar uma Cópia» para o abrir no programa próprio.</p></div>`;
        R.iconizar && R.iconizar(area);
      }
    } catch (e) { area.innerHTML = `<div class="vis2-esp"><div class="caixa-info aviso">${R.esc(e.message)}</div></div>`; }
  };
  // ligações a anexos e à Biblioteca abrem no visualizador (antes abriam logo o leitor de PDF do Windows)
  if (!window.SGRH_WEB) document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0) return;
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.hasAttribute('download')) return;
    const h = a.getAttribute('href') || ''; if (!/^\/(anexos|biblioteca)\//.test(h) || /[?&]baixar=1/.test(h)) return;
    e.preventDefault(); let n = decodeURIComponent(h.split('?')[0].split('/').pop());
    const ax = (R.dados && R.dados.anexos || []).find(x => '/anexos/' + x.ficheiro === h.split('?')[0]); if (ax && ax.nomeOriginal) n = ax.nomeOriginal;
    R.verFicheiro(h, n, ax ? ax.tipo : '');
  }, true);
})();

/* ---------- 2.13: perfis explicados na página Utilizadores ---------- */
(function () {
  const S = '✔', N = '–';
  const linhas = [
    ['Ver fichas, escolas, mapa e relatórios', S, S, S, S, S],
    ['Registar e alterar funcionários, movimentos e documentos', S, S, S, S, N],
    ['Eliminar funcionários e escolas', S, S, S, N, N],
    ['Dados reservados (Previdência, saúde, remunerações)', S, 'se atribuído', 'se atribuído', 'se atribuído', N],
    ['Auditoria de todos os computadores', S, S, S, N, N],
    ['Configurações da instituição', S, S, N, N, N],
    ['Aprovar pedidos de acesso', S, S, N, N, N],
    ['Criar e gerir contas, códigos de ligação, chave de emergência, publicar versões', S, N, N, N, N],
  ];
  R.envolverRota && R.envolverRota('/utilizadores', el => {
    if (el.querySelector('#perfis-tab')) return;
    const d = document.createElement('div'); d.className = 'cartao'; d.id = 'perfis-tab'; d.style.marginTop = '16px';
    d.innerHTML = `<h3>${R.ic('shield-check', 'p')} O Que Cada Perfil Pode Fazer</h3><div class="tab-env"><table class="tab"><thead><tr><th>Função</th><th>Administrador máximo</th><th>Administrador</th><th>Técnico Sénior</th><th>Técnico de RH</th><th>Consulta</th></tr></thead><tbody>${linhas.map(l => `<tr><td>${R.esc(l[0])}</td>${l.slice(1).map(x => `<td style="text-align:center">${R.esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="mudo" style="margin:6px 0 0;font-size:12.5px">O <b>Técnico Sénior</b> é o técnico de confiança da Repartição: gere os dados e vê a auditoria de todos, sem gerir contas nem a ligação à nuvem. Os dados reservados dão-se em «Acessos» na conta de cada pessoa.</p>`;
    el.appendChild(d); R.iconizar && R.iconizar(d);
  });
})();

/* ---------- 2.13: puxar para baixo para actualizar (telemóvel e tablet) ---------- */
(function () {
  let y0 = null, dist = 0, ind = null, ocupado = false;
  const alvo = () => document.getElementById('conteudo');
  const mostrar = d => {
    if (!ind) { ind = document.createElement('div'); ind.id = 'puxar-ind'; ind.innerHTML = '<span class="pi-roda"></span><span class="pi-txt">Puxe para actualizar</span>'; document.body.appendChild(ind); }
    const h = Math.min(d, 110); ind.style.transform = `translate(-50%, ${h - 50}px)`; ind.style.opacity = Math.min(1, d / 70);
    ind.classList.toggle('pronto', d > 75); ind.querySelector('.pi-txt').textContent = d > 75 ? 'Largue para actualizar' : 'Puxe para actualizar';
    ind.querySelector('.pi-roda').style.transform = `rotate(${d * 3}deg)`;
  };
  const esconder = () => { if (ind) { ind.style.transform = 'translate(-50%,-60px)'; ind.style.opacity = 0; ind.classList.remove('a-actualizar'); } };
  document.addEventListener('touchstart', e => { const c = alvo(); if (ocupado || !c || !R.eu || e.touches.length !== 1 || c.scrollTop > 0 || document.querySelector('.fundo-modal,.vis2,#menu-ut')) { y0 = null; return; } if (!c.contains(e.target)) { y0 = null; return; } y0 = e.touches[0].clientY; dist = 0; }, { passive: true });
  document.addEventListener('touchmove', e => { if (y0 == null) return; dist = (e.touches[0].clientY - y0) * 0.55; if (dist > 4) mostrar(dist); else if (ind) esconder(); }, { passive: true });
  document.addEventListener('touchend', async () => {
    if (y0 == null) return; y0 = null;
    if (dist <= 75) { esconder(); return; }
    ocupado = true; ind.classList.add('a-actualizar'); ind.querySelector('.pi-txt').textContent = 'A actualizar…'; ind.style.transform = 'translate(-50%, 14px)';
    try { await R.api('/api/sync/agora', { method: 'POST' }).catch(() => { }); if (R.carregarTudo) await R.carregarTudo(); R.encaminhar && R.encaminhar(); R.actualizarAlertas && R.actualizarAlertas(); }
    finally { setTimeout(() => { esconder(); ocupado = false; }, 500); }
  });
})();

/* ---------- 2.13: listas já filtradas a partir dos cartões (#/funcionarios?sexo=F, #/unidades?tipo=…) ---------- */
(function () {
  const enc0 = R.encaminhar;
  R.encaminhar = function () {
    const h = location.hash || '';
    const mc = h.match(/^#\/carreira\?sep=([a-z]+)$/);
    if (mc) { R.estado.carreira = Object.assign({ sep: 'eleg', car: '', un: '' }, R.estado.carreira, { sep: mc[1] }); history.replaceState(null, '', '#/carreira'); }
    const m = h.match(/^#\/(funcionarios|unidades)\?(.*)$/);
    if (m) {
      const q = new URLSearchParams(m[2]);
      if (m[1] === 'funcionarios') {
        const st = { q: '', sit: 'activos', car: '', un: '', sexo: '', prov: '', hab: '', tipo: '' };
        q.forEach((v, k) => { if (k in st) st[k] = v; });
        R.estado.filtroFunc = st;
      } else { R.estado.filtroUnid = Object.assign({}, R.estado.filtroUnid || {}); q.forEach((v, k) => { R.estado.filtroUnid[k] = v; }); }
      history.replaceState(null, '', '#/' + m[1]);
    }
    return enc0.apply(this, arguments);
  };
  // trocar o ouvinte já registado
  window.removeEventListener('hashchange', enc0); if (R._ligado) window.addEventListener('hashchange', R.encaminhar);
})();

/* ---------- 2.13: Reciclagem – registos eliminados nos últimos 30 dias ---------- */
(function () {
  const g = (R.MENU || []).find(x => x[1].some(i => i[0] === '#/auditoria'));
  if (g && !g[1].some(i => i[0] === '#/reciclagem')) { const k = g[1].findIndex(i => i[0] === '#/auditoria'); g[1].splice(k + 1, 0, ['#/reciclagem', 'trash-2', 'Reciclagem']); }
  const NOMES = { relatorios: 'Relatório periódico', documentos: 'Documento emitido', funcionarios: 'Ficha de funcionário', unidades: 'Escola ou sector', movimentos: 'Movimento', avaliacoes: 'Avaliação', ausencias: 'Ausência', formacoes: 'Formação', processos: 'Expediente', anexos: 'Anexo' };
  R.rota('/reciclagem', async function (el) {
    // 2.14.3 (107): ver o documento antes de o repor, editar campos antes de o repor e eliminação
    // definitiva só do Administrador máximo, com confirmação e Auditoria.
    const max = R.ehMaximo();
    el.innerHTML = R.cabPagina('Reciclagem', 'Registos eliminados nos últimos 30 dias. Quem eliminou (e o Administrador ou o Técnico Sénior) pode vê-los, corrigi-los e repô-los; depois de 30 dias saem da reciclagem. A eliminação definitiva (só Administrador máximo) não pode ser desfeita. Tudo fica na Auditoria.') + '<div class="cartao"><div id="t-rec"><div class="vazio">A ler…</div></div></div>';
    let l = []; try { l = await R.api('/api/reciclagem') || []; } catch (e) { }
    const t = R.tabela(R.$('#t-rec'), { linhas: l.map((x, i) => Object.assign({ id: 'r' + i }, x)), exportar: false, cols: [{ l: 'Eliminado em', v: x => x.data, f: x => R.fdh(x.data) }, { l: 'Por', k: 'utilizador' }, { l: 'Tipo', v: x => NOMES[x.colecao] || x.colecao }, { l: 'Registo', k: 'resumo' }, { l: '', exportar: false, f: x => `<span style="white-space:nowrap">${R.pode('editar') ? `<button class="btn peq" data-ver="${x.colecao}|${R.esc(x.id)}|${R.esc(x.data)}" title="Ver antes de repor">${R.ic('eye', 'p')} Ver</button>` : ''}${R.pode('editar') ? `<button class="btn peq prim" data-rep="${R.esc(x.colecao)}|${R.esc(x.id)}|${R.esc(x.data)}">${R.ic('rotate-ccw', 'p')} Repor</button>` : ''}${max ? `<button class="btn peq perigo" data-elim="${R.esc(x.colecao)}|${R.esc(x.id)}|${R.esc(x.data)}" title="Eliminar definitivamente (não pode ser reposto)">${R.ic('trash-2', 'p')} Eliminar</button>` : ''}</span>` }] });
    const buscar = async (colecao, id, data) => { try { const det = await R.api('/api/reciclagem/detalhe', { corpo: { colecao, id, data }, method: 'POST' }); return det && det.registo ? det.registo : null; } catch (e) { return null; } };
    R.$('#t-rec').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const [colecao, id, data] = (b.dataset.ver || b.dataset.rep || b.dataset.elim || '').split('|');
      if (b.dataset.ver) {
        const reg = await buscar(colecao, id, data);
        if (!reg) return R.aviso('Não foi possível obter o conteúdo deste registo.', 'erro');
        const campos = Object.entries(reg || {}).filter(([k, v]) => v != null && typeof v !== 'object' && !/senha|hash|token/.test(k)).slice(0, 30);
        R.modal({ titulo: 'Ver antes de repor – ' + (NOMES[colecao] || colecao), largura: 'largo', corpo: `<table class="tab"><thead><tr><th>Campo</th><th>Conteúdo</th></tr></thead><tbody>${campos.map(([k, v]) => `<tr><td><b>${R.esc(k)}</b></td><td>${R.esc(String(v).slice(0, 400))}</td></tr>`).join('')}</tbody></table>`, botoes: [{ l: 'Fechar', v: null }] });
      }
      if (b.dataset.rep) {
        const reg = await buscar(colecao, id, data);
        if (!reg) return R.aviso('Não foi possível obter o conteúdo deste registo.', 'erro');
        const campos = Object.entries(reg || {}).filter(([k, v]) => v != null && typeof v !== 'object' && !/^(id|criadoEm|criadoPor)$/.test(k) && !/senha|hash|token/.test(k)).slice(0, 24);
        const r = await R.modal({
          titulo: 'Repor (e corrigir antes, se quiser)', largura: 'largo',
          corpo: `<p class="mudo" style="margin-top:0">Os campos abaixo podem ser corrigidos antes de o registo voltar. Deixe como está para repor tudo igual.</p><div class="form">${campos.map(([k, v]) => `<div class="campo w3"><label>${R.esc(k)}</label><input data-k="${R.esc(k)}" value="${R.esc(String(v))}"></div>`).join('')}</div>`,
          botoes: [{ l: 'Cancelar', v: null }, { l: 'Repor como está', v: {} }, { l: 'Corrigir e Repor', cls: 'prim', acc: m => { const vals = {}; m.querySelectorAll('[data-k]').forEach(i => { if (i.value !== String(reg[i.dataset.k] == null ? '' : reg[i.dataset.k])) vals[i.dataset.k] = i.value; }); return vals; } }]
        });
        if (r === null) return;
        try { await R.api('/api/reciclagem/repor', { method: 'POST', corpo: { colecao, id, data, valores: r || {} } }); await R.carregarTudo(); R.aviso('Registo reposto.' + (r && Object.keys(r).length ? ' (com as correcções)' : ''), 'ok'); R.encaminhar(); } catch (er) { R.aviso(er.message, 'erro'); }
      }
      if (b.dataset.elim) {
        if (!await R.confirmar('<b>Eliminar definitivamente</b> da reciclagem? O registo já NÃO pode ser reposto depois disto. Tudo fica na Auditoria.', 'Eliminar definitivamente', 'perigo', 'Eliminar para sempre')) return;
        try { await R.api('/api/reciclagem/eliminar-definitivo', { method: 'POST', corpo: { colecao, id, data } }); R.aviso('Registo eliminado definitivamente da reciclagem.', 'ok'); R.encaminhar(); } catch (er) { R.aviso(er.message, 'erro'); }
      }
    });
  });
})();

/* ---------- 2.13: feriados com o significado, tolerâncias de ponto, intervalo de sincronização e Configuração por separadores ---------- */
(function () {
  R.FERIADOS_MZ = [
    ['01-01', 'Dia da Fraternidade Universal (Ano Novo)'], ['02-03', 'Dia dos Heróis Moçambicanos'], ['04-07', 'Dia da Mulher Moçambicana'],
    ['05-01', 'Dia Internacional dos Trabalhadores'], ['06-25', 'Dia da Independência Nacional'], ['09-07', 'Dia da Vitória (Acordos de Lusaka)'],
    ['09-25', 'Dia das Forças Armadas de Defesa de Moçambique'], ['10-04', 'Dia da Paz e Reconciliação'], ['12-25', 'Dia da Família']];
  R.feriadosLista = () => (R.cfg.feriadosLista && R.cfg.feriadosLista.length) ? R.cfg.feriadosLista : R.FERIADOS_MZ.map(([d, n]) => ({ data: d, nome: n, tipo: 'Feriado nacional' }));
  R.nomeFeriado = iso => { const md = String(iso).slice(5, 10); const f = R.feriadosLista().find(x => x.data === iso || x.data === md); return f ? f.nome : ''; };
  // dias úteis: também as tolerâncias de ponto com data completa (AAAA-MM-DD)
  const gc = R.gravarConfig;
  R.gravarConfig = async function (cfg) {
    const tb = document.getElementById('fer-tab');
    if (tb) {
      const l = Array.from(tb.querySelectorAll('tr[data-fer]')).map(tr => ({ data: tr.querySelector('[data-c=data]').value.trim(), nome: tr.querySelector('[data-c=nome]').value.trim(), tipo: tr.querySelector('[data-c=tipo]').value })).filter(x => /^(\d{4}-)?\d{2}-\d{2}$/.test(x.data));
      cfg.feriadosLista = l; cfg.feriados = l.filter(x => /^\d{2}-\d{2}$/.test(x.data)).map(x => x.data);
    }
    const ms = document.getElementById('cf-min-sync'); if (ms) cfg.minutosSync = +ms.value;
    return gc.call(this, cfg);
  };
  const GRUPOS = [['inst', 'building-2', 'Instituição', /Instituição|Logótipo/i], ['docs', 'file-text', 'Documentos', /Documentos/i], ['carr', 'trending-up', 'Carreiras e TSU', /Tabela Salarial|Parâmetros/i], ['agenda', 'calendar', 'Agenda e Feriados', /Feriados/i], ['sync', 'refresh-ccw-dot', 'Sincronização', /Sincroniza/i], ['seg', 'lock-keyhole', 'Segurança e Acessos', /Segurança/i], ['mapas', 'map', 'Mapas', /Mapas/i], ['sobre', 'info', 'Sobre', /Sobre/i]];
  R.envolverRota && R.envolverRota('/configuracao', el => {
    if (!R.pode('admin') || el.querySelector('#cf-tabs')) return;
    // feriados: tabela com o significado de cada um
    const fer = el.querySelector('#cf-fer');
    if (fer) {
      const box = document.createElement('div'); box.className = 'cartao'; box.id = 'cf-feriados';
      const linha = x => `<tr data-fer><td><input data-c="data" value="${R.esc(x.data)}" placeholder="MM-DD ou AAAA-MM-DD" style="width:130px"></td><td><input data-c="nome" value="${R.esc(x.nome || '')}" placeholder="Significado"></td><td><select data-c="tipo">${['Feriado nacional', 'Tolerância de ponto', 'Feriado local'].map(t => `<option ${t === x.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></td><td><button type="button" class="btn peq perigo" data-fer-x title="Retirar">${R.ic('x', 'p')}</button></td></tr>`;
      box.innerHTML = `<h3>${R.ic('calendar', 'p')} Feriados e Tolerâncias de Ponto</h3><p class="mudo" style="margin-top:0">Feriados nacionais de Moçambique (Lei do Trabalho e legislação dos feriados). Use MM-DD para os que se repetem todos os anos e AAAA-MM-DD para tolerâncias de ponto e feriados de um só ano. Contam para os dias úteis das férias e das faltas.</p><div class="tab-env"><table class="tab" id="fer-tab"><thead><tr><th>Data</th><th>Significado</th><th>Tipo</th><th></th></tr></thead><tbody>${R.feriadosLista().map(linha).join('')}</tbody></table></div><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn" id="fer-mais">${R.ic('plus', 'p')} Acrescentar</button><button type="button" class="btn" id="fer-repor">${R.ic('rotate-ccw', 'p')} Repor os Feriados Nacionais</button></div>`;
      const cartaoPar = fer.closest('.cartao'); fer.previousElementSibling && fer.previousElementSibling.tagName === 'H3' && fer.previousElementSibling.remove(); fer.type = 'hidden'; const ajuda = fer.nextElementSibling; if (ajuda && ajuda.tagName === 'P') ajuda.remove();
      (cartaoPar && cartaoPar.parentElement ? cartaoPar.parentElement : el).insertAdjacentElement('afterend', box);
      const tb = box.querySelector('tbody');
      box.querySelector('#fer-mais').onclick = () => { tb.insertAdjacentHTML('beforeend', linha({ data: '', nome: '', tipo: 'Tolerância de ponto' })); R.iconizar && R.iconizar(tb); };
      box.querySelector('#fer-repor').onclick = () => { tb.innerHTML = R.FERIADOS_MZ.map(([d, n]) => linha({ data: d, nome: n, tipo: 'Feriado nacional' })).join(''); R.iconizar && R.iconizar(tb); };
      box.addEventListener('click', e => { const x = e.target.closest('[data-fer-x]'); if (x) x.closest('tr').remove(); });
      R.iconizar && R.iconizar(box);
    }
    // intervalo da sincronização automática
    const cs = Array.from(el.querySelectorAll('.cartao')).find(c => /Sincroniza/.test((c.querySelector('h3') || {}).textContent || ''));
    if (cs && !cs.querySelector('#cf-min-sync')) { const v = +R.cfg.minutosSync || 15; cs.insertAdjacentHTML('beforeend', `<div class="form" style="margin-top:10px"><div class="campo w3"><label>Sincronizar automaticamente de</label><select id="cf-min-sync">${[5, 10, 15, 30, 60].map(n => `<option value="${n}" ${n === v ? 'selected' : ''}>${n} em ${n} minutos${n === 15 ? ' (recomendado)' : ''}</option>`).join('')}</select></div></div><p class="mudo" style="font-size:12.5px;margin:4px 0 0">Além disso, o programa sincroniza dois minutos depois de cada alteração e sempre que carregar em «Sincronizar Agora».</p>`); }
    // separadores
    const cartoes = Array.from(el.querySelectorAll('.cartao')).filter(c => !c.parentElement.closest('.cartao'));
    const grupoDe = c => { const t = (c.querySelector('h3') || {}).textContent || ''; const g = GRUPOS.find(x => x[3].test(t)); return g ? g[0] : 'inst'; };
    cartoes.forEach(c => c.dataset.cfGrupo = grupoDe(c));
    const bar = document.createElement('div'); bar.id = 'cf-tabs'; bar.className = 'separadores cf-tabs';
    bar.innerHTML = GRUPOS.filter(g => cartoes.some(c => c.dataset.cfGrupo === g[0])).map(g => `<a data-cft="${g[0]}">${R.ic(g[1], 'p')} ${g[2]}</a>`).join('');
    const cab = el.querySelector('.cab-pagina'); (cab || el.firstElementChild).insertAdjacentElement('afterend', bar);
    const mostrar = k => { R.estado.cfTab = k; bar.querySelectorAll('[data-cft]').forEach(a => a.classList.toggle('activo', a.dataset.cft === k)); cartoes.forEach(c => { c.style.display = c.dataset.cfGrupo === k ? '' : 'none'; }); el.querySelectorAll('.grelha').forEach(g => { const vis = Array.from(g.children).some(x => x.style.display !== 'none'); g.style.display = vis ? '' : 'none'; g.classList.toggle('cf-uma', true); }); };
    bar.querySelectorAll('[data-cft]').forEach(a => a.onclick = () => mostrar(a.dataset.cft));
    mostrar(R.estado.cfTab || 'inst'); R.iconizar && R.iconizar(bar);
  });
})();
/* 2.13 – o editor dos documentos usa o tipo de letra das Configurações */
(function () { const ap = () => { try { const d = R.docsCfg ? R.docsCfg() : null; if (d && d.fonte) document.documentElement.style.setProperty('--fonte-docs', '"' + d.fonte + '"'); } catch (e) { } }; const ini = R.iniciarApp; R.iniciarApp = async function () { const r = await ini.apply(this, arguments); ap(); return r; }; const gc = R.gravarConfig; R.gravarConfig = async function () { const r = await gc.apply(this, arguments); ap(); return r; }; })();

/* ---------- 2.13: sons das notificações à escolha (gerados no próprio programa, sem ficheiros) ---------- */
(function () {
  R.SONS = {
    sino: { n: 'Sino (duas notas)', notas: [[880, 0, .22], [1320, .12, .25]], tipo: 'sine' },
    gota: { n: 'Gota', notas: [[1400, 0, .08], [700, .06, .18]], tipo: 'sine' },
    campainha: { n: 'Campainha', notas: [[988, 0, .15], [1319, .15, .15], [1568, .3, .3]], tipo: 'triangle' },
    suave: { n: 'Toque suave', notas: [[523, 0, .35], [659, .18, .4]], tipo: 'sine' },
    alerta: { n: 'Alerta', notas: [[740, 0, .12], [740, .2, .12], [740, .4, .12]], tipo: 'square' },
    marimba: { n: 'Marimba', notas: [[784, 0, .2], [988, .1, .2], [1175, .2, .3]], tipo: 'sine' },
  };
  R.tocarSom = function (k, vol) {
    const s = R.SONS[k] || R.SONS.sino; const v = Math.max(0.02, Math.min(0.5, (vol == null ? 60 : vol) / 200));
    try { const c = R._audio = R._audio || new (window.AudioContext || window.webkitAudioContext)(); if (c.state === 'suspended') c.resume(); const t = c.currentTime;
      s.notas.forEach(([f, d, dur]) => { const o = c.createOscillator(), g = c.createGain(); o.type = s.tipo; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(s.tipo === 'square' ? v / 3 : v, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d + dur); o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + dur + 0.05); }); } catch (e) { }
  };
  R.somMensagem = function () { const p = (R.eu && R.eu.prefs) || {}; if (p.som === false || p.somTipo === 'silencio') return; R.tocarSom(p.somTipo || 'sino', p.somVolume); };
  R.escolherSom = async function () {
    const p = (R.eu && R.eu.prefs) || {}; let tipo = p.somTipo || (p.som === false ? 'silencio' : 'sino'), vol = p.somVolume == null ? 60 : +p.somVolume;
    const r = await R.modal({ titulo: 'Som das Notificações', largura: 'estreito', corpo: `<p class="mudo" style="margin-top:0">Toca quando chega uma mensagem ou notificação. Clique num som para o ouvir.</p><div class="sons">${Object.entries(R.SONS).map(([k, s]) => `<button type="button" class="som-op ${k === tipo ? 'activo' : ''}" data-som="${k}">${R.ic('bell-ring', 'p')} ${s.n}</button>`).join('')}<button type="button" class="som-op ${tipo === 'silencio' ? 'activo' : ''}" data-som="silencio">${R.ic('x', 'p')} Sem som</button></div><label style="display:block;margin-top:12px">Volume <input type="range" id="som-vol" min="10" max="100" step="10" value="${vol}" style="width:100%"></label>`,
      aoAbrir: m => { m.querySelectorAll('[data-som]').forEach(b => b.onclick = () => { tipo = b.dataset.som; m.querySelectorAll('[data-som]').forEach(x => x.classList.toggle('activo', x === b)); if (tipo !== 'silencio') R.tocarSom(tipo, +m.querySelector('#som-vol').value); }); m.querySelector('#som-vol').onchange = e => { vol = +e.target.value; if (tipo !== 'silencio') R.tocarSom(tipo, vol); }; },
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Guardar', cls: 'prim', acc: m => ({ tipo, vol: +m.querySelector('#som-vol').value }) }] });
    if (!r) return;
    const novo = { somTipo: r.tipo, somVolume: r.vol, som: r.tipo !== 'silencio' };
    R.eu.prefs = Object.assign({}, R.eu.prefs, novo);
    try { await R.api('/api/eu/preferencias', { method: 'POST', corpo: novo }); R.aviso('Som das notificações guardado.', 'ok'); } catch (e) { R.aviso(e.message, 'erro'); }
  };
})();

/* ---------- 2.13: parágrafos escritos como tabela (| a | b |) passam a tabela verdadeira em todas as saídas ---------- */
(function () {
  const ehLinhaTab = t => /^\s*\|.*\|\s*$/.test(t);
  const ehSep = t => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(t);
  R.converterTabelasTextoDoc = function (doc) {
    const ps = Array.from(doc.querySelectorAll('p, div.p')); const usados = new Set();
    ps.forEach(p => {
      if (usados.has(p) || !ehLinhaTab(p.textContent)) return;
      const grupo = [p]; let n = p.nextElementSibling;
      while (n && n.tagName === p.tagName && (ehLinhaTab(n.textContent) || ehSep(n.textContent))) { grupo.push(n); n = n.nextElementSibling; }
      if (grupo.length < 2) return;
      grupo.forEach(x => usados.add(x));
      const linhas = grupo.map(x => x.textContent).filter(t => !ehSep(t)).map(t => t.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim()));
      const t = doc.createElement('table'); t.className = 'tab-md';
      const cab = linhas.shift() || [];
      t.innerHTML = `<thead><tr>${cab.map(c => `<th>${R.esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(r => `<tr>${cab.map((_, i) => `<td>${R.esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody>`;
      grupo[0].replaceWith(t); grupo.slice(1).forEach(x => x.remove());
    });
  };
  const eid = R.embutirImagensDoc;
  R.embutirImagensDoc = async function (doc) { try { R.converterTabelasTextoDoc(doc); } catch (e) { } return eid.call(this, doc); };
  R.embutirImagens = async function (html) {
    if (!/<img|\|/i.test(html || '')) return html;
    const doc = new DOMParser().parseFromString(`<!DOCTYPE html><html><body>${html}</body></html>`, 'text/html');
    await R.embutirImagensDoc(doc); return doc.body.innerHTML;
  };
})();

/* ---------- 2.13: relatórios com índice geral, índice de tabelas, índice de figuras e lista de siglas ---------- */
(function () {
  R.SIGLAS = { 'BR': 'Boletim da República', 'DPE': 'Direcção Provincial de Educação', 'DPET': 'Direcção Provincial de Educação de Tete', 'SDEJT': 'Serviço Distrital de Educação, Juventude e Tecnologia', 'RRH': 'Repartição de Recursos Humanos', 'TSU': 'Tabela Salarial Única', 'EGFAE': 'Estatuto Geral dos Funcionários e Agentes do Estado', 'SCR': 'Subsistema de Carreiras e Remuneração', 'SGRH': 'Sistema de Gestão de Recursos Humanos', 'MINEDH': 'Ministério da Educação e Desenvolvimento Humano', 'MEC': 'Ministério da Educação e Cultura', 'INSS': 'Instituto Nacional de Segurança Social', 'INPS': 'Instituto Nacional de Previdência Social', 'ITP': 'Instrutor e Técnico Pedagógico', 'SAD': 'Sistema de Avaliação do Desempenho', 'SIGEDAP': 'Sistema de Gestão do Desempenho na Administração Pública', 'e-SNGRHE': 'Sistema Nacional de Gestão de Recursos Humanos do Estado (electrónico)', 'e-CAF': 'Cadastro dos Funcionários e Agentes do Estado (electrónico)', 'e-Folha': 'Folha de salário electrónica', 'NUIT': 'Número Único de Identificação Tributária', 'BI': 'Bilhete de Identidade', 'NIB': 'Número de Identificação Bancária', 'EP': 'Escola Primária', 'ES': 'Escola Secundária', 'EPC': 'Escola Primária Completa', 'ESG': 'Escola Secundária Geral', 'ZIP': 'Zona de Influência Pedagógica', 'PdA': 'Programa de Actividades', 'PES': 'Plano Económico e Social', 'PQG': 'Programa Quinquenal do Governo', 'MT': 'Meticais', 'IFP': 'Instituto de Formação de Professores', 'UP': 'Universidade Pedagógica', 'POEMA': 'Programa de Formação em Gestão de Recursos Humanos', 'RH': 'Recursos Humanos', 'N.º': 'Número' };
  R.comIndices = function (html) {
    const doc = new DOMParser().parseFromString(`<!DOCTYPE html><html><body><div id="r">${html}</div></body></html>`, 'text/html');
    const r = doc.getElementById('r'); if (r.querySelector('.indices-auto')) return html;
    const tit = Array.from(r.querySelectorAll('h2, h3')).filter(h => h.textContent.trim());
    const tabs = Array.from(r.querySelectorAll('table')); const figs = Array.from(r.querySelectorAll('img, canvas, svg')).filter(x => !x.closest('.cab-doc, .cabecalho') && !(x.getAttribute('src') || '').includes('emblema'));
    const legTab = t => { const p = t.previousElementSibling; const c = t.querySelector('caption'); return (c && c.textContent.trim()) || (p && /^Tabela/i.test(p.textContent.trim()) ? p.textContent.trim() : ''); };
    const legFig = f => { const fig = f.closest('figure'); const c = fig && fig.querySelector('figcaption'); const n = (f.closest('p') || f).nextElementSibling; return (c && c.textContent.trim()) || (n && /^Figura/i.test(n.textContent.trim()) ? n.textContent.trim() : ''); };
    const texto = r.textContent; const siglas = Object.keys(R.SIGLAS).filter(k => new RegExp('(^|[^A-Za-zÀ-ú])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-zÀ-ú]|$)').test(texto)).sort((a, b) => a.localeCompare(b));
    if (tit.length < 2 && tabs.length < 2 && !siglas.length) return html;
    let n = 0; const ix = tit.map(h => `<p class="ind-${h.tagName === 'H2' ? 1 : 2}" style="margin:0 0 2pt ${h.tagName === 'H2' ? 0 : 14}pt;text-align:left">${R.esc(h.textContent.trim())}</p>`).join('');
    const lt = tabs.map((t, i) => `<p style="margin:0 0 2pt;text-align:left">${R.esc(legTab(t) || ('Tabela ' + (i + 1)))}</p>`).join('');
    const lf = figs.map((f, i) => `<p style="margin:0 0 2pt;text-align:left">${R.esc(legFig(f) || ('Figura ' + (i + 1)))}</p>`).join('');
    const ls = siglas.length ? `<table class="tab-md"><tbody>${siglas.map(k => `<tr><td style="width:22%"><b>${R.esc(k)}</b></td><td>${R.esc(R.SIGLAS[k])}</td></tr>`).join('')}</tbody></table>` : '';
    const bloco = `<div class="indices-auto"><h2 style="text-align:center">Índice</h2>${ix}${lt ? `<h2 style="text-align:center;margin-top:14pt">Índice de Tabelas</h2>${lt}` : ''}${lf ? `<h2 style="text-align:center;margin-top:14pt">Índice de Figuras</h2>${lf}` : ''}${ls ? `<h2 style="text-align:center;margin-top:14pt">Lista de Siglas e Acrónimos</h2>${ls}` : ''}<div class="quebra" style="page-break-after:always"></div></div>`;
    // depois do cabeçalho institucional (primeiro bloco centrado) ou no início
    const cab = r.firstElementChild && /REPÚBLICA DE MOÇAMBIQUE/i.test(r.firstElementChild.textContent) ? r.firstElementChild : null;
    if (cab) cab.insertAdjacentHTML('afterend', bloco); else r.insertAdjacentHTML('afterbegin', bloco);
    n = 0; return r.innerHTML;
  };
})();

/* ---------- 2.13: pré-visualização fiel e segura de Word e Excel; pré-visualizar antes de enviar ---------- */
(function () {
  // HTML vindo de ficheiros: só etiquetas e atributos permitidos (sem scripts, eventos, ligações activas ou estilos perigosos)
  const ETQ = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUB', 'SUP', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'CAPTION', 'COLGROUP', 'COL', 'SPAN', 'DIV', 'IMG', 'HR', 'BLOCKQUOTE', 'PRE', 'CODE', 'FIGURE', 'FIGCAPTION', 'MARK', 'SMALL']);
  const ATR = new Set(['style', 'colspan', 'rowspan', 'class', 'alt', 'title', 'src', 'width', 'height', 'start', 'type']);
  const CSS = /^(text-align|font-weight|font-style|text-decoration|color|background(-color)?|font-size|margin(-left|-right|-top|-bottom)?|padding(-left|-right|-top|-bottom)?|text-indent|vertical-align|width|height|border(-top|-bottom|-left|-right)?(-color|-style|-width)?|border-collapse|line-height|white-space|list-style-type)$/i;
  R.sanitizarHTML = function (html) {
    const doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + String(html || ''), 'text/html');
    const limpar = el => {
      Array.from(el.children).forEach(c => {
        if (!ETQ.has(c.tagName)) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|BASE|FORM|INPUT|BUTTON|TEXTAREA|SELECT|SVG|MATH|TEMPLATE|NOSCRIPT)$/.test(c.tagName)) { c.remove(); return; } limpar(c); c.replaceWith(...Array.from(c.childNodes)); return; }
        Array.from(c.attributes).forEach(a => {
          const n = a.name.toLowerCase();
          if (!ATR.has(n)) { c.removeAttribute(a.name); return; }
          if (n === 'src' && !/^(data:image\/(png|jpe?g|gif|webp|bmp);base64,|blob:)/i.test(a.value)) { c.removeAttribute(a.name); return; }
          if (n === 'style') { const ok = a.value.split(';').map(x => x.trim()).filter(x => { const [p, ...v] = x.split(':'); const val = v.join(':'); return p && CSS.test(p.trim()) && !/url\s*\(|expression|javascript:|@import|behavior/i.test(val); }).join(';'); if (ok) c.setAttribute('style', ok); else c.removeAttribute('style'); }
        });
        limpar(c);
      });
    };
    limpar(doc.body); return doc.body.innerHTML;
  };

  // Word (.docx) → HTML com estilos de carácter, alinhamentos, avanços, listas numeradas, tabelas com células unidas e imagens
  R.docxParaHTML = async function (buf) {
    const zip = await JSZip.loadAsync(buf);
    const f = zip.file('word/document.xml'); if (!f) throw new Error('Ficheiro Word sem conteúdo.');
    const P = new DOMParser(), xml = P.parseFromString(await f.async('string'), 'application/xml');
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const at = (el, n) => el ? (el.getAttributeNS(W, n) || el.getAttribute('w:' + n) || '') : '';
    const fil = (el, n) => el ? Array.from(el.childNodes).filter(x => x.localName === n) : [];
    const um = (el, n) => fil(el, n)[0] || null;
    // relações (imagens) e numeração
    const rels = {}; const rf = zip.file('word/_rels/document.xml.rels');
    if (rf) Array.from(P.parseFromString(await rf.async('string'), 'application/xml').getElementsByTagName('Relationship')).forEach(r => rels[r.getAttribute('Id')] = r.getAttribute('Target'));
    const imgs = {}; for (const [id, t] of Object.entries(rels)) { const z = zip.file('word/' + t.replace(/^\/?word\//, '').replace(/^\.\.\//, '')); if (z && /\.(png|jpe?g|gif|bmp|webp)$/i.test(t)) { const ext = t.split('.').pop().toLowerCase().replace('jpg', 'jpeg'); imgs[id] = `data:image/${ext};base64,` + await z.async('base64'); } }
    const numFmt = {}; const nf = zip.file('word/numbering.xml');
    if (nf) { const nx = P.parseFromString(await nf.async('string'), 'application/xml'); const abs = {}; Array.from(nx.getElementsByTagNameNS(W, 'abstractNum')).forEach(a => { abs[at(a, 'abstractNumId')] = {}; fil(a, 'lvl').forEach(l => abs[at(a, 'abstractNumId')][at(l, 'ilvl')] = at(um(l, 'numFmt'), 'val')); }); Array.from(nx.getElementsByTagNameNS(W, 'num')).forEach(n => numFmt[at(n, 'numId')] = abs[at(um(n, 'abstractNumId'), 'val')] || {}); }
    const cor = v => /^[0-9A-F]{6}$/i.test(v || '') ? '#' + v : '';
    const run = r => {
      const pr = um(r, 'rPr'); let t = '';
      Array.from(r.childNodes).forEach(x => {
        if (x.localName === 't') t += R.esc(x.textContent); else if (x.localName === 'tab') t += '&emsp;'; else if (x.localName === 'br') t += at(x, 'type') === 'page' ? '<hr>' : '<br>';
        else if (x.localName === 'drawing' || x.localName === 'pict') { const b = x.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip')[0] || x.getElementsByTagName('v:imagedata')[0]; const id = b && (b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || b.getAttribute('r:embed') || b.getAttribute('r:id')); const ext = x.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', 'extent')[0]; const w = ext ? Math.round(+ext.getAttribute('cx') / 9525) : 0; if (id && imgs[id]) t += `<img src="${imgs[id]}" alt=""${w ? ` style="width:${Math.min(w, 640)}px;max-width:100%"` : ''}>`; }
      });
      if (!t) return '';
      if (pr) {
        const st = []; const c = cor(at(um(pr, 'color'), 'val')); if (c && c !== '#000000') st.push('color:' + c);
        const sz = +at(um(pr, 'sz'), 'val'); if (sz && sz !== 22 && sz !== 24) st.push('font-size:' + (sz / 2) + 'pt');
        const hl = at(um(pr, 'highlight'), 'val'); if (hl && hl !== 'none') st.push('background-color:' + ({ yellow: '#fff59d', green: '#c8e6c9', cyan: '#b2ebf2', lightGray: '#eee' }[hl] || '#fff59d'));
        const sh = cor(at(um(pr, 'shd'), 'fill')); if (sh) st.push('background-color:' + sh);
        if (st.length) t = `<span style="${st.join(';')}">${t}</span>`;
        const on = n => { const e = um(pr, n); return e && !/^(0|false)$/.test(at(e, 'val')); };
        if (on('b')) t = `<b>${t}</b>`; if (on('i')) t = `<i>${t}</i>`; if (um(pr, 'u') && at(um(pr, 'u'), 'val') !== 'none') t = `<u>${t}</u>`; if (on('strike')) t = `<s>${t}</s>`;
        const va = at(um(pr, 'vertAlign'), 'val'); if (va === 'superscript') t = `<sup>${t}</sup>`; else if (va === 'subscript') t = `<sub>${t}</sub>`;
      }
      return t;
    };
    const para = p => {
      const pr = um(p, 'pPr'); const nome = at(um(pr, 'pStyle'), 'val'); const jc = at(um(pr, 'jc'), 'val');
      let h = ''; Array.from(p.childNodes).forEach(x => { if (x.localName === 'r') h += run(x); else if (x.localName === 'hyperlink' || x.localName === 'smartTag' || x.localName === 'ins') fil(x, 'r').forEach(r => h += run(r)); });
      const st = []; if (jc === 'center') st.push('text-align:center'); else if (jc === 'right' || jc === 'end') st.push('text-align:right'); else if (jc === 'both') st.push('text-align:justify');
      const ind = um(pr, 'ind'); if (ind) { const l = +at(ind, 'left') || +at(ind, 'start'); const fl = +at(ind, 'firstLine'); if (l) st.push('margin-left:' + Math.round(l / 15) + 'px'); if (fl) st.push('text-indent:' + Math.round(fl / 15) + 'px'); }
      const sp = um(pr, 'spacing'); if (sp && at(sp, 'after') !== '') st.push('margin-bottom:' + Math.round(+at(sp, 'after') / 15) + 'px');
      const estilo = st.length ? ` style="${st.join(';')}"` : '';
      const m = /Heading(\d)|T[ií]tulo\s?(\d)|^Title$/i.exec(nome); if (m) { const n = Math.min(6, +(m[1] || m[2] || 0) + 1); return `<h${n}${estilo}>${h}</h${n}>`; }
      const np = um(pr, 'numPr'); if (np) { const fmt = (numFmt[at(um(np, 'numId'), 'val')] || {})[at(um(np, 'ilvl'), 'val') || '0'] || 'bullet'; return `<li data-l="${fmt === 'bullet' ? 'ul' : 'ol'}" data-n="${+at(um(np, 'ilvl'), 'val') || 0}"${estilo}>${h}</li>`; }
      return `<p${estilo}>${h || '&nbsp;'}</p>`;
    };
    const tabela = tb => {
      const linhas = fil(tb, 'tr').map(tr => fil(tr, 'tc')); const out = [];
      linhas.forEach((cels, i) => {
        let col = 0; const tds = [];
        cels.forEach(tc => {
          const pr = um(tc, 'tcPr'); const span = +at(um(pr, 'gridSpan'), 'val') || 1; const vm = um(pr, 'vMerge'); const vmv = vm ? (at(vm, 'val') || 'continue') : '';
          if (vmv === 'continue') { col += span; return; }
          let rs = 1; if (vmv === 'restart') { for (let j = i + 1; j < linhas.length; j++) { let c2 = 0, achou = false; for (const t2 of linhas[j]) { const p2 = um(t2, 'tcPr'); const s2 = +at(um(p2, 'gridSpan'), 'val') || 1; if (c2 === col) { const v2 = um(p2, 'vMerge'); achou = v2 && (at(v2, 'val') || 'continue') === 'continue'; break; } c2 += s2; } if (achou) rs++; else break; } }
          const sh = cor(at(um(pr, 'shd'), 'fill')); const va = at(um(pr, 'vAlign'), 'val');
          const st = [sh ? 'background-color:' + sh : '', va === 'center' ? 'vertical-align:middle' : va === 'bottom' ? 'vertical-align:bottom' : ''].filter(Boolean).join(';');
          tds.push(`<td${span > 1 ? ` colspan="${span}"` : ''}${rs > 1 ? ` rowspan="${rs}"` : ''}${st ? ` style="${st}"` : ''}>${bloco(tc)}</td>`); col += span;
        });
        out.push(`<tr>${tds.join('')}</tr>`);
      });
      return `<table class="simples">${out.join('')}</table>`;
    };
    const bloco = el => Array.from(el.childNodes).map(x => x.localName === 'p' ? para(x) : x.localName === 'tbl' ? tabela(x) : x.localName === 'sdt' ? bloco(um(x, 'sdtContent') || x) : '').join('');
    let html = bloco(xml.getElementsByTagNameNS(W, 'body')[0]);
    html = html.replace(/(<li data-l="(ul|ol)"[^>]*>.*?<\/li>)+/gs, m => { const t = /data-l="(ul|ol)"/.exec(m)[1]; return `<${t}>${m.replace(/ data-l="(ul|ol)" data-n="\d+"/g, '')}</${t}>`; });
    return R.sanitizarHTML(html);
  };

  // Excel → tabela própria (com células unidas e valores formatados), sem usar o HTML gerado pela biblioteca
  R.xlsxParaHTML = function (ws) {
    if (!ws || !ws['!ref']) return '<p class="mudo">Folha vazia.</p>';
    const rg = XLSX.utils.decode_range(ws['!ref']); const maxR = Math.min(rg.e.r, rg.s.r + 1999), maxC = Math.min(rg.e.c, rg.s.c + 99);
    const tapado = new Set(), uniao = {};
    (ws['!merges'] || []).forEach(m => { uniao[m.s.r + ',' + m.s.c] = m; for (let r = m.s.r; r <= m.e.r; r++) for (let c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) tapado.add(r + ',' + c); });
    let h = '<table class="simples"><thead><tr><th></th>'; for (let c = rg.s.c; c <= maxC; c++) h += `<th>${XLSX.utils.encode_col(c)}</th>`; h += '</tr></thead><tbody>';
    for (let r = rg.s.r; r <= maxR; r++) {
      h += `<tr><th>${r + 1}</th>`;
      for (let c = rg.s.c; c <= maxC; c++) {
        if (tapado.has(r + ',' + c)) continue;
        const cel = ws[XLSX.utils.encode_cell({ r, c })]; const m = uniao[r + ',' + c];
        const v = cel ? (cel.w != null ? cel.w : cel.v != null ? String(cel.v) : '') : '';
        h += `<td${m ? ` colspan="${m.e.c - m.s.c + 1}" rowspan="${m.e.r - m.s.r + 1}"` : ''}${cel && cel.t === 'n' ? ' style="text-align:right"' : ''}>${R.esc(v)}</td>`;
      }
      h += '</tr>';
    }
    h += '</tbody></table>'; if (rg.e.r > maxR || rg.e.c > maxC) h += '<p class="mudo">Mostram-se as primeiras 2000 linhas e 100 colunas.</p>';
    return h;
  };
  if (window.XLSX && XLSX.utils) { const orig = XLSX.utils.sheet_to_html; XLSX.utils.sheet_to_html = (ws, o) => (o && o._original) ? orig(ws, o) : R.xlsxParaHTML(ws); }

  // o visualizador só abre endereços deste programa (ou ficheiros já carregados no navegador)
  const verAnt = R.verFicheiro;
  R.urlVisualizavel = url => { const s = String(url || ''); if (/^(blob:|data:(image|application\/pdf))/i.test(s)) return true; if (/^\/(?!\/)/.test(s)) return true; try { const u = new URL(s, location.href); return u.origin === location.origin && !/^javascript:/i.test(s); } catch (e) { return false; } };
  R.verFicheiro = function (url, nome, tipo) { if (!R.urlVisualizavel(url)) { R.aviso('Endereço de ficheiro recusado pelo visualizador.', 'erro'); return Promise.resolve(); } return verAnt.call(this, url, nome, tipo); };

  // 2.18.0: texto de um .doc (Word 97–2003) sem formatação – sequências de texto em cp1252 e em UTF-16LE
  R.textoDeDoc = function (buf) {
    const b = new Uint8Array(buf); const linhas = []; const W1252 = { 0x80: '€', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x96: '–', 0x97: '—' };
    const ok8 = c => (c >= 0x20 && c < 0x7f) || c >= 0xa0 || c === 0x0d || c === 0x09 || !!W1252[c];
    let cur = '';
    const fim = () => { const t = cur.replace(/\r/g, '\n').trim(); if (t.length >= 6 && (t.match(/[A-Za-zÀ-ÿ]/g) || []).length / t.length > 0.55) linhas.push(t); cur = ''; };
    // UTF-16LE (texto em Unicode no ficheiro)
    for (let i = 0; i + 1 < b.length; i += 2) { const c = b[i] | (b[i + 1] << 8); if ((c >= 0x20 && c < 0xd800) || c === 0x0d || c === 0x09) cur += String.fromCharCode(c); else fim(); } fim();
    const u16 = linhas.join('\n');
    linhas.length = 0;
    for (let i = 0; i < b.length; i++) { const c = b[i]; if (ok8(c)) cur += W1252[c] || String.fromCharCode(c); else fim(); } fim();
    const c8 = linhas.join('\n');
    return (u16.length > c8.length ? u16 : c8).slice(0, 400000);
  };
  // «Pré-visualizar» ao lado de qualquer escolha de ficheiro, antes de o enviar
  R.previsualizarLocal = file => { const u = URL.createObjectURL(file); const p = R.verFicheiro(u, file.name, file.type); setTimeout(() => URL.revokeObjectURL(u), 10 * 60 * 1000); return p; };
  document.addEventListener('change', e => {
    const inp = e.target; if (!inp || inp.type !== 'file' || inp.dataset.semPrevia) return;
    let b = inp.nextElementSibling && inp.nextElementSibling.classList.contains('btn-previa') ? inp.nextElementSibling : null;
    const fs = Array.from(inp.files || []).filter(f => /\.(pdf|docx|xlsx|xls|ods|csv|jpe?g|png|gif|webp|bmp|txt)$/i.test(f.name));
    if (!fs.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'btn peq btn-previa'; b.style.marginLeft = '6px'; inp.insertAdjacentElement('afterend', b); }
    b.innerHTML = R.ic('eye', 'p') + ' Pré-visualizar' + (fs.length > 1 ? ' (' + fs.length + ')' : '');
    b.onclick = async () => { if (fs.length === 1) return R.previsualizarLocal(fs[0]); const k = await R.modal({ titulo: 'Pré-visualizar', corpo: fs.map((f, i) => `<p><a href="#" data-pv="${i}">${R.esc(f.name)}</a></p>`).join(''), botoes: [{ l: 'Fechar', v: null }], aoAbrir: m => m.querySelectorAll('[data-pv]').forEach(a => a.onclick = ev => { ev.preventDefault(); R.previsualizarLocal(fs[+a.dataset.pv]); }) }); return k; };
  }, true);
})();

/* ---------- 2.13: Formação em RH – Carreiras Antigas, Quadro de Pessoal, Mudança de Carreira e Impacto Orçamental ---------- */
(function () {
  if (!R.MODULOS_RH || R.MODULOS_RH.some(m => m.id === 'rh13')) return;
  const X = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const svg = (h, corpo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ${h}" font-family="Segoe UI, Arial, sans-serif"><defs><marker id="s" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#33424a"/></marker></defs><rect width="800" height="${h}" fill="#fff"/>${corpo}</svg>`;
  const cx = (x, y, w, h, t, cor = '#0d4a36', fundo = '#e7f2ec', tam = 14) => { const l = String(t).split('|'); const y0 = y + h / 2 - (l.length - 1) * tam * 0.62 + tam * 0.35; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fundo}" stroke="${cor}" stroke-width="2"/>` + l.map((s, i) => `<text x="${x + w / 2}" y="${y0 + i * tam * 1.25}" text-anchor="middle" font-size="${tam}" font-weight="${i ? 400 : 700}" fill="#1d2b33">${X(s)}</text>`).join(''); };
  const st = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#33424a" stroke-width="2.5" fill="none" marker-end="url(#s)"/>`;
  const tx = (x, y, t, tam = 13, anc = 'middle', peso = 400) => `<text x="${x}" y="${y}" text-anchor="${anc}" font-size="${tam}" font-weight="${peso}" fill="#33424a">${X(t)}</text>`;
  const fig = (n, tit, s) => `<figure class="frh-fig"><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}" alt="${X(tit)}" style="width:100%"><figcaption>Figura ${n} – ${X(tit)}</figcaption></figure>`;
  const n0 = R.MODULOS_RH.length;
  const EQ = () => (R.EQUIV_BASE || []).map(e => `<tr><td>${R.esc(e[0])}</td><td>${R.esc(e[1])}</td><td>${R.esc(e[2])}</td><td>${R.esc(e[3])}</td></tr>`).join('');
  const sal = (n, e) => R.salario ? R.salario(n, e) : 0;
  const mt = v => v ? R.num(v) + ' MT' : '—';
  R.MODULOS_RH.push(
    { id: 'rh13', t: 'Carreiras Antigas: Como Ler um Processo de Antes da TSU', ic: 'history',
      html: () => fig(n0 + 1, 'Da classe e escalão antigos ao nível e escalão da TSU', svg(240, cx(20, 40, 220, 80, 'Regime de 2009|Docente N3, classe C, escalão 2', '#7a5a00', '#fdf3d6') + st(244, 80, 290, 80) + cx(295, 40, 210, 80, 'Enquadramento 2023|auditoria A-TSU', '#245b8f', '#e3eef9') + st(509, 80, 555, 80) + cx(560, 40, 220, 80, 'TSU|nível e escalão (ex.: 7B)', '#0d4a36', '#e7f2ec') + tx(400, 175, 'A classe e o escalão antigos continuam na ficha para ler os actos anteriores a 2023.', 13) + tx(400, 200, 'Os actos novos usam só o nível e o escalão da TSU.', 13))) +
        `<p>Até 2022, a posição de cada funcionário escrevia-se com a <b>carreira</b>, a <b>classe</b> e o <b>escalão</b>. No regime de 1998 e de 2009 as classes eram <b>E</b> (ingresso), <b>C</b>, <b>B</b>, <b>A</b> e <b>U</b> (classe única), e os escalões eram numéricos. As carreiras docentes iam de <b>Docente N5</b> (habilitação mais baixa) a <b>Docente N1</b> (licenciatura).</p>
        <p>Com a <b>Tabela Salarial Única</b> (Lei n.º 5/2022) e o enquadramento definitivo de 2023, cada pessoa passou a ter um <b>nível</b> (1 a 21) e um <b>escalão</b> (C, B ou A). Cuidado: no regime antigo «classe C» e na TSU «escalão C» são coisas diferentes – a letra é a mesma, o significado não.</p>
        <table class="tab"><thead><tr><th>Carreira antiga</th><th>Habilitação típica</th><th>Carreira na TSU</th><th>Designação actual</th></tr></thead><tbody>${EQ()}</tbody></table>
        <h4>Como ler um despacho antigo</h4><ol><li>Veja a <b>data</b> do acto e procure em «Carreiras: Antes e Agora» o regime em vigor nessa data.</li><li>Leia a carreira, a classe e o escalão escritos no despacho e registe-os nos campos <b>Classe (sistema antigo)</b> e <b>Escalão (antigo)</b> da ficha.</li><li>Confirme o nível e o escalão actuais na folha de salário ou no recibo (Portal FAE) e na auditoria A-TSU.</li><li>Nunca «converta» a classe antiga em escalão da TSU à mão: use o enquadramento oficial.</li></ol>`,
      p: [['Que classes existiam no regime de 1998/2009?', ['E, C, B, A e U', 'Só A e B', '1 a 21'], 0], ['A classe «E» era…', ['a classe de ingresso', 'a mais alta', 'a classe única'], 0], ['A «classe C» antiga é o mesmo que o «escalão C» da TSU?', ['Não: a letra é igual mas o significado é diferente', 'Sim, sempre', 'Só nos docentes'], 0], ['Qual era a carreira docente com licenciatura no regime de 2009?', ['Docente N1', 'Docente N5', 'Docente N3'], 0], ['Onde se registam a classe e o escalão antigos?', ['Nos campos próprios da ficha (sistema antigo)', 'Nas Observações apenas', 'Não se registam'], 0], ['Antes de ler um despacho antigo, deve-se…', ['ver a data e o regime em vigor nessa data', 'aplicar a TSU actual', 'pedir ao assistente que invente'], 0], ['Como se obtém o nível e escalão actuais de alguém?', ['Pelo enquadramento oficial (A-TSU), folha ou recibo', 'Convertendo a classe à mão', 'Pela idade'], 0], ['Em que ano ficou definitivo o enquadramento na TSU?', ['2023', '1987', '2009'], 0]] },
    { id: 'rh14', t: 'Quadro de Pessoal: Lugares Previstos, Ocupados e Vagos', ic: 'school',
      html: () => fig(n0 + 2, 'Quadro de pessoal: previsto = ocupado + vago', svg(230, cx(30, 40, 200, 80, 'Lugares previstos|aprovados por diploma', '#245b8f', '#e3eef9') + tx(260, 88, '=', 28) + cx(290, 40, 200, 80, 'Ocupados|funcionários providos', '#0d4a36', '#e7f2ec') + tx(520, 88, '+', 28) + cx(550, 40, 200, 80, 'Vagos|só com cabimento', '#a03d2e', '#fdeceb') + tx(400, 175, 'Os contratados e os que estão em formação aparecem à parte; a vaga só se preenche com cabimento orçamental.', 13))) +
        `<p>O <b>quadro de pessoal</b> é a lista aprovada dos lugares de cada carreira num serviço. Para cada carreira compara-se o <b>previsto</b>, o <b>ocupado</b> (funcionários providos) e o <b>vago</b>. Os agentes contratados fora do quadro contam-se à parte.</p>
        <p>No programa: <b>Planificação de Efectivos › Quadro de pessoal</b> mostra estes números por carreira; o Painel mostra o efectivo «Quadro Definitivo». Uma vaga <b>não</b> é autorização para admitir: precisa de cabimento orçamental e do procedimento de recrutamento.</p>
        <h4>Rotina anual</h4><ol><li>Actualizar o previsto quando sai um diploma novo.</li><li>Conferir o ocupado com a folha de salário do mês.</li><li>Identificar vagas por carreira e por escola.</li><li>Cruzar com as necessidades (Planificação de Efectivos) antes de propor admissões.</li></ol>`,
      p: [['O que é o quadro de pessoal?', ['A lista aprovada de lugares por carreira', 'A lista de faltas', 'O horário das aulas'], 0], ['Previsto é igual a…', ['ocupado mais vago', 'contratados menos vagos', 'efectivo total da escola'], 0], ['Uma vaga autoriza logo a admissão?', ['Não: precisa de cabimento e de recrutamento', 'Sim, sempre', 'Só nas escolas primárias'], 0], ['Os agentes contratados fora do quadro…', ['contam-se à parte', 'ocupam lugares do quadro', 'não existem'], 0], ['Com que se confere o ocupado todos os meses?', ['A folha de salário', 'O calendário escolar', 'O mapa do distrito'], 0], ['Onde se vêem as necessidades por escola?', ['Em Planificação de Efectivos', 'Nas Preferências', 'Na Reciclagem'], 0]] },
    { id: 'rh15', t: 'Mudança e Conversão de Carreira', ic: 'graduation-cap',
      html: () => fig(n0 + 3, 'Docente: subir de carreira conforme a habilitação', svg(260, cx(20, 150, 170, 70, 'Docente N4|nível básico', '#7a5a00', '#fdf3d6') + st(194, 185, 220, 150) + cx(225, 100, 170, 70, 'Docente N3|nível médio', '#245b8f', '#e3eef9') + st(399, 135, 425, 100) + cx(430, 50, 170, 70, 'Docente N2|médio + formação', '#245b8f', '#e3eef9') + st(604, 85, 625, 60) + cx(610, 10, 170, 60, 'Docente N1|licenciatura', '#0d4a36', '#e7f2ec') + tx(200, 245, 'Passar a Instrutor e Técnico Pedagógico (N3 ou N1) é CONVERSÃO de carreira, pela função exercida.', 13, 'start'))) +
        `${R.REGRAS && R.REGRAS.find(r => r.id === 'mud') ? `<div class="caixa-info"><b>Regra</b> – nível académico superior ao exigido pela carreira actual (Decreto n.º 36/2025, art. 20).</div>` : ''}
        <p>A <b>mudança de carreira</b> acontece quando a pessoa concluiu uma habilitação mais alta do que a exigida pela sua carreira e passa para a carreira seguinte <b>da mesma família</b>, começando essa carreira nova. Nos docentes a ordem é <b>N4 → N3 → N2 → N1</b>.</p>
        <p>A <b>conversão de carreira</b> é outra coisa: a pessoa passa para <b>outra carreira</b> por causa das funções que de facto exerce. Exemplo: o docente que trabalha como técnico pedagógico (fora da sala de aula) é convertido em <b>Instrutor e Técnico Pedagógico</b> – N3 com o nível médio, N1 com a licenciatura –, mesmo sem habilitação nova.</p>
        <p>Na nova carreira a pessoa entra no <b>escalão C</b> do nível que garanta, pelo menos, o vencimento que já tinha (nunca perde salário). Por isso o programa procura, dentro dos níveis da carreira de destino, o primeiro nível cujo escalão C não é inferior ao vencimento actual.</p>
        <p>Em <b>Progressão e Promoção › Mudança e Conversão de Carreira</b> aparecem as mudanças e as conversões possíveis, os que vão ficar elegíveis quando acabarem o curso e o <b>plano do gestor</b> (que actos, em que ano, com o impacto orçamental). Para isso, registe na ficha <b>Em formação</b>, o <b>grau em curso</b>, o <b>ano de início</b> e a <b>duração</b> (4 anos para a licenciatura, em regra).</p>`,
      p: [['Quando há mudança de carreira?', ['Quando se conclui uma habilitação superior à exigida', 'Ao fim de 3 anos em qualquer caso', 'Quando se muda de escola'], 0], ['Um docente que trabalha como técnico pedagógico passa a Instrutor e Técnico Pedagógico. Que acto é?', ['Conversão de carreira', 'Mudança de carreira', 'Progressão'], 0], ['Qual é a ordem nas carreiras docentes?', ['N4 → N3 → N2 → N1', 'N1 → N2 → N3 → N4', 'Não há ordem'], 0], ['Em que escalão se entra na nova carreira?', ['No escalão C do nível que garanta o vencimento que já tinha', 'Sempre no escalão A', 'No escalão antigo'], 0], ['A mudança de carreira pode fazer perder salário?', ['Não', 'Sim, sempre', 'Só no primeiro ano'], 0], ['Que dados da ficha permitem prever quem vai ficar elegível?', ['Em formação, grau em curso, ano de início e duração', 'Telefone e endereço', 'Mês da prova de vida'], 0], ['Quantos anos dura, em regra, a licenciatura na previsão?', ['4', '1', '7'], 0], ['Para onde mais pode mudar um docente com a habilitação certa?', ['Instrutor e Técnico Pedagógico', 'Auxiliar Administrativo', 'Nenhuma outra'], 0], ['Onde se vê a lista dos elegíveis?', ['Em Progressão e Promoção › Mudança de Carreira', 'Nas Mensagens', 'Na Biblioteca'], 0]] },
    { id: 'rh16', t: 'Impacto Orçamental de Progressões, Promoções e Mudanças', ic: 'calculator',
      html: () => { const a = sal(7, 'C'), b = sal(7, 'B'), c = sal(8, 'C'); return fig(n0 + 4, 'Impacto orçamental anual = diferença mensal × número de meses', svg(230, cx(30, 40, 220, 80, 'Vencimento novo|(depois do acto)', '#0d4a36', '#e7f2ec') + tx(275, 88, '−', 28) + cx(300, 40, 200, 80, 'Vencimento actual', '#7a5a00', '#fdf3d6') + tx(525, 88, '×', 28) + cx(550, 40, 220, 80, 'Vencimentos no ano|(13, ou os que faltam)', '#245b8f', '#e3eef9') + tx(400, 175, 'Some as diferenças de todos os elegíveis para obter o encargo do ano e propor o cabimento.', 13))) +
        `<p>Cada progressão, promoção ou mudança de carreira aumenta a despesa com salários. O <b>impacto orçamental</b> de um acto é a <b>diferença mensal</b> entre o vencimento novo e o actual, multiplicada pelos <b>meses</b> em que vai ser pago: num ano completo, 12 meses mais o <b>13º vencimento</b> (13 vezes); se o acto tiver efeitos a meio do ano, só os meses que faltam (e a parte proporcional do 13º).</p>
        <table class="tab"><thead><tr><th>Exemplo (TSU em vigor)</th><th class="num">Actual</th><th class="num">Novo</th><th class="num">Diferença mensal</th><th class="num">Ano completo (13 vencimentos)</th></tr></thead><tbody>
        <tr><td>Progressão 7C → 7B</td><td class="num">${mt(a)}</td><td class="num">${mt(b)}</td><td class="num">${mt(b - a)}</td><td class="num">${mt((b - a) * 13)}</td></tr>
        <tr><td>Promoção 7C → 8C</td><td class="num">${mt(a)}</td><td class="num">${mt(c)}</td><td class="num">${mt(c - a)}</td><td class="num">${mt((c - a) * 13)}</td></tr></tbody></table>
        <p>O programa calcula o impacto de todos os elegíveis em <b>Progressão e Promoção</b> (progressões, promoções e mudanças de carreira) e mostra o total mensal e anual. Use esses totais para pedir o <b>cabimento</b> antes de propor os despachos. Os subsídios que dependem do vencimento (por exemplo, de localização) também sobem: confira-os no recibo do mês seguinte.</p>`; },
      p: [['Como se calcula o impacto orçamental anual de um acto?', ['Diferença mensal × vencimentos pagos no ano (13 num ano completo)', 'Vencimento novo × 2', 'Número de anos de serviço × 12'], 0], ['Se o acto tiver efeitos a meio do ano, conta-se…', ['só os meses que faltam', 'sempre 12 meses', 'nenhum mês'], 0], ['Para que serve o total do impacto?', ['Para pedir o cabimento orçamental', 'Para marcar férias', 'Para a prova de vida'], 0], ['Onde se vê o impacto de todos os elegíveis?', ['Em Progressão e Promoção', 'Na Biblioteca', 'No Mapa'], 0], ['Que actos têm impacto orçamental?', ['Progressão, promoção e mudança de carreira', 'Só as férias', 'Só as faltas'], 0], ['Depois do acto, onde se confirma o novo vencimento?', ['No recibo de salário do mês seguinte', 'No calendário', 'Nas Preferências'], 0]] }
  );
})();

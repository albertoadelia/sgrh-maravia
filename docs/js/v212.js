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
    const t = R.temaDoAparelho() || ((R.eu.prefs || {}).tema) || R.eu.tema || '';
    if (t && t !== R.temaActual) R.aplicarTema(t);
  };
  const guardarTema = async (t, soAparelho) => {
    R.aplicarTema(t);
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
    m.innerHTML = `<div class="mu-cab">${R.fotoUtilizador ? R.fotoUtilizador(eu, 48) : ''}<div><b>${R.esc(eu.nome || eu.utilizador || '')}</b><small>${R.esc(eu.utilizador || '')} · ${R.esc(eu.perfil || '')}</small></div></div>
      <div class="mu-sec"><small class="mu-tit">Tema</small><div class="mu-temas">${temas.map(([k, l, ic]) => `<button type="button" class="mu-tema${t === k ? ' activo' : ''}" data-tema="${k}">${R.ic(ic, 'p')}${l}</button>`).join('')}<button type="button" class="mu-tema" data-a="temas">${R.ic('palette', 'p')}Outros</button></div>
        <label class="mu-check"><input type="checkbox" id="mu-so-aqui" ${soAqui ? 'checked' : ''}> Usar este tema só neste aparelho</label></div>
      <div class="mu-sec">${itemMU('perfil', 'user', 'O Meu Perfil')}${itemMU('prefs', 'settings', 'Preferências')}${itemMU('senha', 'key-round', 'Alterar a Palavra-passe')}${itemMU('acess', 'type', 'Leitura e Acessibilidade')}${itemMU('novidades', 'sparkles', 'O Que Há de Novo')}${itemMU('visita', 'compass', 'Visita Guiada')}${itemMU('guia', 'book-open', 'Guião do Utilizador')}${!instalada() && web() ? itemMU('instalar', 'smartphone', 'Instalar no Telemóvel ou Computador') : ''}</div>
      <div class="mu-sec">${itemMU('bloquear', 'lock-keyhole', 'Bloquear', '<kbd>Ctrl+L</kbd>')}${itemMU('sair', 'log-out', web() ? 'Terminar a Sessão' : 'Trocar de Utilizador')}${!web() && R.desligarComputador ? itemMU('desligar', 'unplug', 'Desligar Este Computador') : ''}${!web() && (R.pode('admin') || !(R.estadoServidor || {}).modoRede) ? itemMU('encerrar', 'power', 'Encerrar o Programa') : ''}</div>`;
    document.body.appendChild(m); R.iconizar && R.iconizar(m);
    requestAnimationFrame(() => m.classList.add('aberto'));
    setTimeout(() => document.addEventListener('pointerdown', foraMenuUt, true), 0);
    m.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { m.querySelectorAll('[data-tema]').forEach(x => x.classList.remove('activo')); b.classList.add('activo'); guardarTema(b.dataset.tema, m.querySelector('#mu-so-aqui').checked); });
    m.querySelector('#mu-so-aqui').onchange = e => { if (e.target.checked) { try { localStorage.setItem(TEMA_AP, R.temaActual || 'auto'); } catch (er) { } } else guardarTema(R.temaActual || 'auto', false); };
    m.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a; fecharMenuUt();
      if (a === 'temas') return R.escolherTema();
      if (a === 'perfil') return R.meuPerfil();
      if (a === 'prefs') return R.preferencias();
      if (a === 'senha') return R.mudarSenha();
      if (a === 'acess') return R.opcoesAcessibilidade();
      if (a === 'novidades') return R.mostrarNovidades();
      if (a === 'visita') return R.visitaGuiada();
      if (a === 'guia') return R.irPara ? R.irPara('#/guia') : (location.hash = '#/guia');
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
    const area = v.querySelector('#vis2-area'); let zoom = 1, redesenhar = null;
    const fechar = () => { v.classList.remove('aberto'); document.removeEventListener('keydown', tecla, true); setTimeout(() => v.remove(), 200); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) { e.preventDefault(); mudarZoom('+'); } if ((e.ctrlKey || e.metaKey) && e.key === '-') { e.preventDefault(); mudarZoom('-'); } };
    document.addEventListener('keydown', tecla, true);
    const mudarZoom = d => { zoom = d === '0' ? 1 : Math.min(4, Math.max(0.4, zoom * (d === '+' ? 1.2 : 1 / 1.2))); v.querySelector('#vis2-z').textContent = Math.round(zoom * 100) + '%'; redesenhar && redesenhar(); };
    v.querySelectorAll('[data-z]').forEach(b => b.onclick = () => mudarZoom(b.dataset.z));
    v.querySelector('[data-a="fechar"]').onclick = fechar;
    v.querySelector('[data-a="baixar"]').onclick = () => transferir(baixar, nome);
    v.querySelector('[data-a="imprimir"]').onclick = () => {
      if (img || pdf) { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f); const d = f.contentDocument; d.open(); d.write(`<html><head><style>@page{margin:12mm}body{margin:0}img{width:100%;page-break-after:always}</style></head><body>${Array.from(area.querySelectorAll('canvas,img')).map(c => `<img src="${c.tagName === 'CANVAS' ? c.toDataURL('image/png') : c.src}">`).join('')}</body></html>`); d.close(); setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 4000); }, 400); }
      else { const w = area.querySelector('.vis-doc,.vis-tab,pre'); if (w && R.imprimir) R.imprimir(w.outerHTML, nome || 'Documento'); }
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
        if (ext === 'docx') area.innerHTML = `<div class="vis2-papel"><div class="vis-doc">${await R.docxParaHTML(buf)}</div></div>`;
        else if (['xlsx', 'xls', 'ods', 'csv'].includes(ext) && window.XLSX) {
          const wb = XLSX.read(buf, { type: 'array' });
          area.innerHTML = `<div class="vis2-papel largo"><div class="vis-abas">${wb.SheetNames.map((n, i) => `<button type="button" class="btn peq ${i ? '' : 'prim'}" data-aba="${i}">${R.esc(n)}</button>`).join('')}</div><div class="vis-tab"></div></div>`;
          const mostrar = i => { area.querySelector('.vis-tab').innerHTML = XLSX.utils.sheet_to_html(wb.Sheets[wb.SheetNames[i]], { editable: false }).replace(/<table/, '<table class="simples"'); area.querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('prim', +b.dataset.aba === i)); };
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

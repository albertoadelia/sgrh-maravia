/* SGRH-Marávia 2.16.1 – correcções do pedido de 8/12/2026
   1. Entrada automática: com a palavra-passe certa escrita, o ecrã de entrada e o ecrã de bloqueio entram
      sozinhos (sem Enter). Depois de uma pausa de 0,45 s na escrita pergunta-se ao programa (ou à Web,
      localmente) se a palavra-passe confere – resposta só sim/não, limitada, sem contar como falha.
   2. Anexos: «Melhorar a resolução» também para PDF (cada página é desenhada em alta resolução, melhorada
      e o PDF é refeito), além das fotografias.
   3. Sincronização: aspecto próprio na versão Web (cartões só de leitura em grelha) e no programa. */
(function () {
  'use strict';
  const R = window.R; if (!R) return;

  /* ---------- 1. entrada automática ---------- */
  const confere = async (url, corpo) => {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SGRH-CSRF': R.csrfToken ? R.csrfToken() : '' }, body: JSON.stringify(corpo) });
      if (!r.ok) return false;
      const j = await r.json().catch(() => ({}));
      return j && j.ok === true;
    } catch (e) { return false; }
  };
  const ligarAuto = (inp, obterCorpo, url, podeTentar) => {
    if (!inp || inp.dataset.auto2161) return;
    inp.dataset.auto2161 = '1';
    let t = null, ultimo = '', seq = 0;
    inp.addEventListener('input', () => {
      clearTimeout(t);
      const v = inp.value;
      if (v.length < 4 || v === ultimo || (podeTentar && !podeTentar())) return;
      t = setTimeout(async () => {
        if (inp.value !== v) return;
        ultimo = v; const meu = ++seq;
        const ok = await confere(url, obterCorpo());
        if (!ok || meu !== seq || inp.value !== v || !document.body.contains(inp)) return;
        const f = inp.closest('form'); if (!f) return;
        inp.classList.add('senha-certa');
        if (typeof f.requestSubmit === 'function') f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true }));
      }, 450);
    });
  };
  const procurar = () => {
    const s = document.getElementById('e-s'), u = document.getElementById('e-u');
    if (s && u) ligarAuto(s, () => ({ utilizador: u.value, senha: s.value }), '/api/senha-confere', () => u.value.trim().length > 0);
    const b = document.getElementById('bq-s');
    if (b) ligarAuto(b, () => ({ senha: b.value }), '/api/desbloquear/confere', () => !R._bqPin);
  };
  new MutationObserver(procurar).observe(document.documentElement, { childList: true, subtree: true });
  procurar();

  /* ---------- 2. melhorar PDF nos anexos ---------- */
  // Recebe um Blob PDF; devolve um Blob PDF com as páginas desenhadas a 200 ppp e melhoradas com a mesma
  // receita das fotografias (R.melhorarCanvas, se existir; senão contraste e nitidez suaves).
  const melhorarCanvasBasico = cv => {
    const cx = cv.getContext('2d'); const im = cx.getImageData(0, 0, cv.width, cv.height); const d = im.data;
    let min = 255, max = 0;
    for (let i = 0; i < d.length; i += 16) { const l = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; if (l < min) min = l; if (l > max) max = l; }
    const esc = max - min > 20 ? 255 / (max - min) : 1;
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, (d[i + k] - min) * esc));
    cx.putImageData(im, 0, 0); return cv;
  };
  R.melhorarPdf = async function (blob, aoProgresso) {
    if (!window.pdfjsLib && R.carregarPdfJs) await R.carregarPdfJs();
    if (!window.pdfjsLib) throw new Error('O leitor de PDF não está disponível neste aparelho.');
    if (!R.pdfDigitalizado) throw new Error('O gerador de PDF digitalizado não está disponível.');
    const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    const pags = [];
    for (let p = 1; p <= doc.numPages; p++) {
      aoProgresso && aoProgresso(p, doc.numPages);
      const pag = await doc.getPage(p); const vp1 = pag.getViewport({ scale: 1 });
      const esc = Math.min(200 / 72, 3508 / Math.max(vp1.width, vp1.height)); // 200 ppp; no máximo A4 a 300 ppp
      const vp = pag.getViewport({ scale: esc });
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      await pag.render({ canvasContext: g, viewport: vp }).promise;
      if (R.aplicarFiltroDoc) { try { R.aplicarFiltroDoc(cv, 'melhorado'); } catch (e) { melhorarCanvasBasico(cv); } } else melhorarCanvasBasico(cv);
      const b = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.88));
      pags.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: cv.width, h: cv.height, ppp: esc * 72 });
      cv.width = cv.height = 0;
    }
    return R.pdfDigitalizado(pags, 'auto');
  };
  // PDF digitalizado = páginas sem texto (só imagem); um PDF com texto não se converte em imagem
  R.pdfEDigitalizado = async function (blob) {
    try {
      if (!window.pdfjsLib && R.carregarPdfJs) await R.carregarPdfJs();
      const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      let letras = 0; const n = Math.min(doc.numPages, 3);
      for (let p = 1; p <= n; p++) { const t = await (await doc.getPage(p)).getTextContent(); letras += t.items.reduce((a, x) => a + String(x.str || '').trim().length, 0); }
      return letras < 40 * n;
    } catch (e) { return false; }
  };
  // Processo Digital › Anexar: opção «Melhorar a resolução das digitalizações» também para PDF
  const prepararAnexar = () => {
    const up = document.getElementById('up-b'); if (!up || up.dataset.v2161) return;
    up.dataset.v2161 = '1';
    const op = document.createElement('label'); op.className = 'mudo'; op.style.cssText = 'display:inline-flex;gap:6px;align-items:center;margin:8px 0 0 12px';
    let pref = true; try { pref = localStorage.getItem('sgrh-melhorar-pdf') !== '0'; } catch (e) { }
    op.innerHTML = `<input type="checkbox" id="up-melhorar" ${pref ? 'checked' : ''}> Melhorar a resolução dos PDF digitalizados (como nas fotografias)`;
    up.insertAdjacentElement('afterend', op);
    op.querySelector('input').onchange = e => { try { localStorage.setItem('sgrh-melhorar-pdf', e.target.checked ? '1' : '0'); } catch (er) { } };
  };
  new MutationObserver(prepararAnexar).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('click', async ev => {
    const up = ev.target && ev.target.closest && ev.target.closest('#up-b'); if (!up || up.dataset.pronto2161 === '1') { if (up) up.dataset.pronto2161 = ''; return; }
    const chk = document.getElementById('up-melhorar'), inp = document.getElementById('up-fic');
    if (!chk || !chk.checked || !inp || !inp.files || ![...inp.files].some(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name))) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const dt = new DataTransfer(); let n = 0;
    up.disabled = true; const txt = up.innerHTML;
    try {
      for (const f of inp.files) {
        if ((/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) && f.size < 60e6 && await R.pdfEDigitalizado(f)) {
          const b = await R.melhorarPdf(f, (p, t) => { up.innerHTML = `${R.ic('loader', 'p roda')} A melhorar «${R.esc(f.name)}» – página ${p} de ${t}…`; R.iconizar && R.iconizar(up); });
          dt.items.add(new File([b], f.name, { type: 'application/pdf', lastModified: Date.now() })); n++;
        } else dt.items.add(f);
      }
      inp.files = dt.files;
    } catch (e) { R.aviso('Não foi possível melhorar o PDF (' + e.message + '); segue o original.', 'aviso'); }
    up.innerHTML = txt; up.disabled = false;
    if (n) R.aviso(n + ' PDF digitalizado(s) melhorado(s) antes de anexar.', 'ok');
    up.dataset.pronto2161 = '1'; up.click();
  }, true);
})();

/* ---------- 4. Windows Hello (PIN, rosto ou impressão digital do computador) para desbloquear ---------- */
(function () {
  'use strict';
  const R = window.R; if (!R) return;
  const WEB = () => !!(window.SGRH_WEB_INTERNO && window.SGRH_WEB_INTERNO.modo && window.SGRH_WEB_INTERNO.modo() === 'web');
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const deB64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  R.helloPossivel = async () => {
    if (WEB() || !window.PublicKeyCredential || location.hostname !== 'localhost') return false;
    try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) { return false; }
  };
  R.activarHello = async function () {
    if (!(await R.helloPossivel())) return R.aviso(location.hostname !== 'localhost' ? 'O Windows Hello só funciona na janela do programa. Feche e volte a abrir o SGRH-Marávia.' : 'Este computador não tem Windows Hello configurado (Definições do Windows › Contas › Opções de início de sessão).', 'aviso');
    try {
      const o = await R.api('/api/eu/hello/inicio', { method: 'POST', corpo: {} });
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: deB64u(o.desafio), rp: { id: o.rp, name: 'SGRH-Marávia' },
        user: { id: deB64u(o.uid), name: o.nome, displayName: (R.eu && R.eu.nome) || o.nome },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        excludeCredentials: (o.excluir || []).map(id => ({ type: 'public-key', id: deB64u(id) })), timeout: 90000, attestation: 'none'
      } });
      const rsp = cred.response;
      if (typeof rsp.getPublicKey !== 'function') throw new Error('Este navegador interno é antigo demais para o Windows Hello; actualize o Microsoft Edge WebView2.');
      await R.api('/api/eu/hello/fim', { method: 'POST', corpo: { id: b64u(cred.rawId), clientDataJSON: b64u(rsp.clientDataJSON), spki: b64u(rsp.getPublicKey()), alg: rsp.getPublicKeyAlgorithm(), authData: rsp.getAuthenticatorData ? b64u(rsp.getAuthenticatorData()) : '', nome: 'Este computador' } });
      R.aviso('Windows Hello activado: no ecrã de bloqueio, use «Desbloquear com Windows Hello».', 'ok');
      return true;
    } catch (e) { if (e && e.name === 'NotAllowedError') return R.aviso('Pedido cancelado ou recusado no Windows Hello.', 'aviso'); if (e && e.name === 'InvalidStateError') return R.aviso('O Windows Hello já está activado neste computador.', 'ok'); R.aviso('Não foi possível activar o Windows Hello: ' + (e.message || e), 'erro'); }
  };
  R.desbloquearHello = async function () {
    const o = await R.api('/api/desbloquear/hello/inicio', { method: 'POST', corpo: {} });
    if (!o.disponivel) throw new Error('O Windows Hello não está activado para esta conta neste computador.');
    const a = await navigator.credentials.get({ publicKey: { challenge: deB64u(o.desafio), rpId: o.rp, allowCredentials: o.ids.map(id => ({ type: 'public-key', id: deB64u(id), transports: ['internal'] })), userVerification: 'required', timeout: 90000 } });
    const r = a.response;
    await R.api('/api/desbloquear/hello', { method: 'POST', corpo: { id: b64u(a.rawId), clientDataJSON: b64u(r.clientDataJSON), authenticatorData: b64u(r.authenticatorData), signature: b64u(r.signature) } });
  };
  // ecrã de bloqueio: botão (só quando há registo neste computador)
  const noBloqueio = async () => {
    const d = document.getElementById('ecra-bloqueio'); if (!d || d.dataset.hello) return; d.dataset.hello = '1';
    if (!(await R.helloPossivel())) return;
    let est = null; try { est = await R.api('/api/desbloquear/hello/estado'); } catch (e) { return; } // 2.20.0: /api/eu/hello dá 423 com a sessão bloqueada
    if (!est || !est.registados) return;
    const sair = d.querySelector('#bq-sair'); if (!sair) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.id = 'bq-hello'; b.style.cssText = 'width:100%;justify-content:center;margin-top:8px';
    b.innerHTML = `${R.ic('fingerprint', 'p')} Desbloquear com Windows Hello`; const pr = d.querySelector('form .btn.prim'); (pr || sair).insertAdjacentElement(pr ? 'afterend' : 'beforebegin', b); R.iconizar && R.iconizar(b); // 2.20.0: logo a seguir a «Desbloquear»
    b.onclick = async () => { b.disabled = true; try { await R.desbloquearHello(); R.removerBloqueio(); R.aviso('Sessão desbloqueada (Windows Hello).', 'ok'); } catch (e) { if (!(e && e.name === 'NotAllowedError')) R.aviso(e.message || String(e), 'erro'); b.disabled = false; } };
  };
  new MutationObserver(() => { if (document.getElementById('ecra-bloqueio')) noBloqueio(); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  // O Meu Perfil: activar/retirar
  const perfilAnt = R.meuPerfil;
  if (perfilAnt) R.meuPerfil = function () {
    const r = perfilAnt.apply(this, arguments);
    setTimeout(async () => {
      const d = document.querySelector('#pf-v2154'); if (!d || d.querySelector('#pf-hello') || !(await R.helloPossivel())) return;
      let est = { registados: 0 }; try { est = await R.api('/api/eu/hello'); } catch (e) { }
      const w = document.createElement('div'); w.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px';
      const pintar = n => { w.innerHTML = `<button type="button" class="btn peq" id="pf-hello">${R.ic('fingerprint', 'p')} ${n ? 'Retirar o Windows Hello' : 'Activar o Windows Hello'}</button><span class="mudo">${n ? 'Desbloqueio com o PIN, rosto ou impressão digital do Windows activo.' : 'Desbloqueie com o PIN, o rosto ou a impressão digital do próprio Windows.'}</span>`; R.iconizar && R.iconizar(w);
        w.querySelector('#pf-hello').onclick = async () => { if (n) { if (!(await R.confirmar('Retirar o Windows Hello deste computador?'))) return; try { await R.api('/api/eu/hello', { method: 'DELETE' }); pintar(0); } catch (e) { R.erro(e); } } else if (await R.activarHello()) pintar(1); }; };
      pintar(est.registados); d.appendChild(w);
    }, 350);
    return r;
  };
})();

/* ---------- 3. Sincronização: aspecto da Web diferente do programa ---------- */
(function () {
  const R = window.R; if (!R || !R.envolverRota) return;
  const WEB = () => !!(window.SGRH_WEB_INTERNO && window.SGRH_WEB_INTERNO.modo && window.SGRH_WEB_INTERNO.modo() === 'web');
  R.envolverRota('/sincronizacao', el => {
    el.classList.toggle('sy-web', WEB()); el.classList.toggle('sy-prog', !WEB());
    if (WEB() && !el.querySelector('.sy-web-faixa')) {
      const f = document.createElement('div'); f.className = 'caixa-info sy-web-faixa';
      f.innerHTML = `${R.ic('globe', 'p')} <span><b>Versão Web.</b> Aqui vê o estado e sincroniza; a ligação à nuvem, as actualizações e o segredo da conta mudam-se só no <b>programa</b> do computador da Repartição.</span>`;
      const seps = el.querySelector('.sy-seps'); (seps || el.firstElementChild || el).insertAdjacentElement(seps ? 'afterend' : 'beforebegin', f); R.iconizar && R.iconizar(f);
    }
  });
})();

/* ---------- 5. Centro de Notificações vivo (11.2) ----------
   Antes era estático: o que chegava com a janela aberta só aparecia ao fechar e voltar a abrir. Agora:
   – actualiza-se sozinho quando chega uma notificação (e de 30 em 30 s, para os «há x min»);
   – filtros rápidos (Todas, Por ler, Mensagens, Sincronização, Pedidos, Alertas);
   – resumo diário: na primeira entrada do dia, os alertas urgentes e os aniversariantes viram notificações. */
(function () {
  const R = window.R; if (!R || !R.notificar) return;
  const notAnt = R.notificar;
  R.notificar = function () { const r = notAnt.apply(this, arguments); try { document.dispatchEvent(new CustomEvent('sgrh-notif')); } catch (e) { } return r; };
  const relativo = iso => { const s = (Date.now() - new Date(iso).getTime()) / 1000; if (!(s >= 0)) return ''; if (s < 60) return 'agora mesmo'; if (s < 3600) return 'há ' + Math.round(s / 60) + ' min'; if (s < 86400) return 'há ' + Math.round(s / 3600) + ' h'; const d = Math.round(s / 86400); return d === 1 ? 'ontem' : 'há ' + d + ' dias'; };
  let filtro = 'todas';
  const enfeitar = m => {
    const corpo = m.querySelector('#cn-corpo'); if (!corpo) return;
    const lista = corpo.querySelector('.lista-notif');
    if (lista && !corpo.querySelector('.cn-filtros')) {
      const f = document.createElement('div'); f.className = 'cn-filtros';
      f.innerHTML = [['todas', 'Todas'], ['nova', 'Por ler'], ['mensagem', 'Mensagens'], ['sync', 'Sincronização'], ['pedido', 'Pedidos'], ['alerta', 'Alertas']].map(([k, t]) => `<button type="button" class="pilula ${filtro === k ? 'activa' : ''}" data-f="${k}">${t}</button>`).join('');
      lista.insertAdjacentElement('beforebegin', f);
      f.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtro = b.dataset.f; f.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('activa', x === b)); aplicar(); });
    }
    const l = R.notificacoes(); const porId = {}; l.forEach(x => porId[x.id] = x);
    const aplicar = () => corpo.querySelectorAll('.notif-item').forEach(a => { const x = porId[a.dataset.id] || {}; a.hidden = !(filtro === 'todas' || (filtro === 'nova' ? !x.lida : x.tipo === filtro)); });
    corpo.querySelectorAll('.notif-item').forEach(a => { const x = porId[a.dataset.id]; if (!x) return; let t = a.querySelector('.nt-rel'); if (!t) { t = document.createElement('small'); t.className = 'nt-rel mudo'; a.appendChild(t); } t.textContent = relativo(x.quando); t.title = R.fdh ? R.fdh(x.quando) : x.quando; });
    aplicar();
  };
  const redesenhar = () => { const m = document.querySelector('.centro-notif'); if (!m) return; const md = m.closest('.fundo-modal') || m; const act = md.querySelector('#cn-sep .activo'); if (act) act.click(); setTimeout(() => enfeitar(md), 0); };
  document.addEventListener('sgrh-notif', redesenhar);
  setInterval(() => { const m = document.querySelector('.centro-notif'); if (m) enfeitar(m.closest('.fundo-modal') || m); }, 30000);
  new MutationObserver(() => { const m = document.querySelector('.centro-notif'); if (m) { const md = m.closest('.fundo-modal') || m; if (!md.querySelector('.cn-filtros') && md.querySelector('.lista-notif')) enfeitar(md); else if (md.querySelector('.notif-item:not(:has(.nt-rel))')) enfeitar(md); } }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  // resumo diário
  const depAnt = R.depoisDeEntrar;
  R.depoisDeEntrar = function () {
    const r = depAnt && depAnt.apply(this, arguments);
    setTimeout(() => {
      try {
        if (!R.eu) return; const k = 'sgrh-notif-dia-' + R.eu.utilizador, hoje = new Date().toISOString().slice(0, 10);
        if (localStorage.getItem(k) === hoje) return; localStorage.setItem(k, hoje);
        const urg = (R.alertas || []).filter(x => x.n >= 3).length;
        if (urg) R.notificar('alerta', urg + ' alerta(s) urgente(s) hoje', 'Prazos e situações que pedem acção (abra «Alertas e Prazos»).', '');
        const fs = (R.dados && R.dados.funcionarios) || []; const md = hoje.slice(5);
        const anivs = fs.filter(f => f && f.activo !== false && String(f.dataNasc || f.dataNascimento || '').slice(5, 10) === md);
        if (anivs.length) R.notificar('info', anivs.length === 1 ? 'Aniversário hoje: ' + anivs[0].nome : anivs.length + ' aniversariantes hoje', anivs.slice(0, 5).map(f => f.nome).join(', ') + (anivs.length > 5 ? '…' : ''), '');
      } catch (e) { }
    }, 4000);
    return r;
  };
})();

/* ---------- 6. Acessibilidade (11.3): «Saltar para o conteúdo» e foco visível ---------- */
(function () {
  const a = document.getElementById('saltar-conteudo'); if (!a) return;
  a.addEventListener('click', e => { e.preventDefault(); const c = document.getElementById('conteudo'); if (c) { c.setAttribute('tabindex', '-1'); c.focus(); } });
  // botões só com ícone ganham um nome acessível a partir do título
  const nomear = raiz => (raiz.querySelectorAll ? raiz.querySelectorAll('button:not([aria-label])[title], a.btn:not([aria-label])[title]') : []).forEach(b => { if (!b.textContent.trim()) b.setAttribute('aria-label', b.title); });
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && nomear(n)))).observe(document.documentElement, { childList: true, subtree: true });
  nomear(document);
})();

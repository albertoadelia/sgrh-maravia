/* SGRH-Marávia 2.5 – Mensagens privadas (cifradas de ponta a ponta), orientações do Chefe, quem está ligado
   e assistente. Autor: Alberto Adélia Manhice. */
'use strict';

R._msgs = { lista: [], naoLidas: 0, t: 0 };
R.carregarMensagens = async function () {
  try { const r = await R.api('/api/mensagens'); R._msgs = Object.assign(r, { t: Date.now() }); } catch (e) { }
  return R._msgs;
};
R.actualizarMensagens = function () {
  const el = R.$('#n-mensagens'); if (!el) return;
  const n = R._msgs.naoLidas || 0; el.textContent = n; el.classList.toggle('oculto', !n);
};
/* 2.7 – som curto (gerado, sem ficheiros) só quando chega algo novo */
R.somMensagem = function () {
  if (R.eu && R.eu.prefs && R.eu.prefs.som === false) return;
  try { const c = R._audio = R._audio || new (window.AudioContext || window.webkitAudioContext)(); const t = c.currentTime;
    [[880, 0], [1320, 0.12]].forEach(([f, d]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.22); o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + 0.25); }); } catch (e) { }
};
/* verificação leve (local) de 8 em 8 segundos; o programa recebe da nuvem de 20 em 20 s */
R._msgUlt = null;
setInterval(async () => {
  if (!R.eu || R._bloqueado || document.hidden && Math.random() < 0.5) return;
  let v; try { v = await R.api('/api/mensagens/novas'); } catch (e) { return; }
  const antes = R._msgs.naoLidas || 0;
  if (R._msgUlt !== null && v.ultima !== R._msgUlt) {
    await R.carregarMensagens();
    if ((R._msgs.naoLidas || 0) > antes) { R.somMensagem(); if (!/^#\/mensagens/.test(location.hash)) R.aviso('Tem uma mensagem nova.'); R.notificar && R.notificar('mensagem', 'Mensagem nova', 'Abra as Mensagens para ler.', '#/mensagens'); }
    if (/^#\/mensagens/.test(location.hash) && R._redesenharMsgs) R._redesenharMsgs();
  }
  R._msgUlt = v.ultima; R._msgs.naoLidas = v.naoLidas; R.actualizarMensagens();
}, 8000);
(function () { const ia = R.iniciarApp; R.iniciarApp = async function () { await ia.apply(this, arguments); await R.carregarMensagens(); R.actualizarMensagens(); }; })();

R.EMOJIS = '😀 😃 😄 😁 😊 🙂 😉 😍 🤝 👍 👎 👏 🙏 💪 👌 ✌️ 🤔 😮 😢 😂 😅 😎 🎉 🎂 ✅ ❌ ⚠️ ❗ ❓ 📌 📎 📄 📅 ⏰ 📞 ✉️ 🏫 📚 ✏️ 💼 ❤️ ⭐ 🔔 🇲🇿'.split(' ');
R.tamFicheiro = n => n > 1048576 ? R.num(n / 1048576, 1) + ' MB' : R.num(Math.max(1, n / 1024), 0) + ' KB';
R.lerBase64 = f => new Promise((ok, mal) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = () => mal(new Error('Não foi possível ler ' + f.name)); fr.readAsDataURL(f); });
R.iconeFicheiro = (nome, tipo) => /^image\//.test(tipo || '') ? 'image' : /pdf$/i.test(nome) ? 'file-text' : /\.(zip|rar|7z)$/i.test(nome) ? 'file-archive' : /\.(xlsx?|ods|csv)$/i.test(nome) ? 'file-spreadsheet' : 'file';

R.rota('/mensagens', async function (el) {
  const st = R.estado.msg = R.estado.msg || { com: '' };
  await R.carregarMensagens();
  let pres = []; try { pres = await R.api('/api/presenca'); } catch (e) { }
  let contactos = []; try { contactos = await R.api('/api/mensagens/contactos'); } catch (e) { }
  const uts = contactos.filter(u => u.utilizador !== R.eu.utilizador);
  const nomeDe = l => { const u = contactos.find(x => x.utilizador === l); return u ? (u.nome || l) : l; };
  const ligado = l => pres.some(p => p.utilizador === l);
  let conv = {}, chaves = [];
  const agrupar = () => {
    conv = {};
    (R._msgs.mensagens || []).forEach(m => {
      const grupo = m.todos || m.orientacao || (m.para || []).length > 1;
      const k = grupo ? '#orientacoes' : (m.de === R.eu.utilizador ? (m.para || [])[0] : m.de);
      if (!k) return; (conv[k] = conv[k] || []).push(m);
    });
    chaves = Object.keys(conv).sort((a, b) => (conv[b][conv[b].length - 1].quando || '').localeCompare(conv[a][conv[a].length - 1].quando || ''));
  };
  agrupar();
  if (!st.com && !matchMedia('(max-width: 700px)').matches) st.com = chaves[0] || ''; // no telemóvel começa pela lista, como no WhatsApp
  el.innerHTML = R.cabPagina('Mensagens', 'Mensagens privadas entre utilizadores: só o remetente e os destinatários as conseguem ler (cifradas de ponta a ponta). Chegam em poucos segundos quando há Internet.', `<button class="btn prim" id="ms-nova">${R.ic('plus', 'p')} Nova Mensagem</button>${R.pode('admin') ? `<button class="btn" id="ms-ori">${R.ic('send', 'p')} Orientação a Todos</button>` : ''}`) +
    (R._msgs.chave === false ? '<div class="caixa-info aviso">Para abrir as suas mensagens, termine a sessão e volte a entrar (a sua chave abre-se com a palavra-passe).</div>' : '') +
    `<div class="msg-grelha"><div class="cartao msg-lista"><div id="ms-convs"></div></div><div class="cartao msg-fio"><div id="ms-fio"></div></div></div>`;
  const pintarLista = () => {
    R.$('#ms-convs').innerHTML = `<h3>Conversas</h3>${chaves.length ? chaves.map(k => { const l = conv[k]; const u = l[l.length - 1]; const nl = l.filter(m => !m.lida).length; return `<a class="msg-conv ${k === st.com ? 'activa' : ''}" data-com="${R.esc(k)}"><span class="msg-av">${k === '#orientacoes' ? R.ic('send') : R.iniciais(nomeDe(k))}${k !== '#orientacoes' && ligado(k) ? '<i class="pres"></i>' : ''}</span><span class="msg-t"><b>${R.esc(k === '#orientacoes' ? 'Orientações e Grupos' : nomeDe(k))}</b><small>${R.esc(u.apagada ? 'Mensagem apagada' : String(u.texto || (u.anexos ? '📎 Anexo' : '(mensagem fechada)')).slice(0, 60))}</small></span><span class="msg-q">${R.haQuanto ? R.esc(R.haQuanto(u.quando)) : ''}${nl ? `<i class="contador-l">${nl}</i>` : ''}</span></a>`; }).join('') : '<p class="mudo">Ainda não há conversas.</p>'}
      <h3 style="margin-top:16px">Ligados Agora</h3>${pres.filter(p => p.utilizador !== R.eu.utilizador).map(p => `<a class="msg-conv" data-nova="${R.esc(p.utilizador)}"><span class="msg-av">${R.iniciais(p.nome)}<i class="pres"></i></span><span class="msg-t"><b>${R.esc(p.nome || p.utilizador)}</b><small>${R.esc(p.computador || '')}</small></span></a>`).join('') || '<p class="mudo">Ninguém mais ligado neste momento.</p>'}`;
    el.querySelectorAll('[data-com]').forEach(a => a.onclick = () => { st.com = a.dataset.com; pintarLista(); desenhar(); });
    el.querySelectorAll('[data-nova]').forEach(a => a.onclick = () => { st.com = a.dataset.nova; if (!conv[st.com]) conv[st.com] = []; pintarLista(); desenhar(); });
  };
  const fio = R.$('#ms-fio');
  let pendentes = []; // anexos escolhidos para a próxima mensagem
  const estadoMsg = m => { if (m.de !== R.eu.utilizador) return ''; const l = Object.keys(m.lidaPor || {}).filter(x => x !== R.eu.utilizador); return l.length ? `<span class="msg-est lida" title="Lida">${R.ic('check-check', 'p')}</span>` : `<span class="msg-est" title="Enviada">${R.ic('check', 'p')}</span>`; };
  const podeEditar = m => m.de === R.eu.utilizador && !m.apagada && (Date.now() - new Date(m.quando).getTime()) < 15 * 60000;
  const bolha = m => {
    if (m.apagada) return `<div class="bolha apagada ${m.de === R.eu.utilizador ? 'minha' : ''}"><i>${R.ic('ban', 'p')} Esta mensagem foi apagada</i><small class="hora">${R.fdh(m.quando)}</small>${m.de === R.eu.utilizador ? `<button type="button" class="ligacao-btn msg-rasto" data-rasto="${m.id}" title="Retirar também esta indicação, em todos os aparelhos">${R.ic('eraser', 'p')} Remover o rasto</button>` : ''}</div>`;
    const ax = (m.anexos || []).map((a, n) => a.expirado ? `<span class="msg-anexo exp">${R.ic('clock', 'p')} ${R.esc(a.nome)} – já não está disponível</span>` :
      `<span class="msg-anexo">${(/^image\//.test(a.tipo || '') || /\.(png|jpe?g|gif|webp|bmp)$/i.test(a.nome || '')) ? `<img src="/api/mensagens/${m.id}/anexos/${n}" alt="${R.esc(a.nome)}" data-ver="${m.id}/${n}">` : ''}<a href="#" data-ver="${m.id}/${n}" data-nome="${R.esc(a.nome)}" data-tipo="${R.esc(a.tipo || '')}">${R.ic(R.iconeFicheiro(a.nome, a.tipo), 'p')} ${R.esc(a.nome)}</a> <small>${R.tamFicheiro(a.tam || 0)} · até ${R.fd(a.expira)}</small> <a class="mudo" href="/api/mensagens/${m.id}/anexos/${n}?baixar=1" title="Guardar">${R.ic('download', 'p')}</a></span>`).join('');
    return `<div class="bolha ${m.de === R.eu.utilizador ? 'minha' : ''} ${m.orientacao ? 'orientacao' : ''}" data-id="${m.id}">${m.orientacao ? `<small><b>${R.ic('send', 'p')} Orientação</b></small><br>` : ''}${m.de !== R.eu.utilizador ? `<small><b>${R.esc(m.deNome || nomeDe(m.de))}</b></small><br>` : ''}${m.assunto ? `<b>${R.esc(m.assunto)}</b><br>` : ''}${m.fechada ? '<i class="mudo">Mensagem que não pode ser aberta nesta conta (palavra-passe redefinida).</i>' : (m.texto === '📎' && ax ? '' : R.esc(m.texto || '').replace(/\n/g, '<br>'))}${ax ? `<div class="msg-anexos">${ax}</div>` : ''}
      <small class="hora">${m.editadaEm ? 'editada · ' : ''}${R.fdh(m.quando)} ${estadoMsg(m)}</small>${m.de === R.eu.utilizador && !m.fechada ? `<span class="msg-accoes">${podeEditar(m) ? `<button type="button" data-ed="${m.id}" title="Editar (até 15 minutos)">${R.ic('pencil', 'p')}</button>` : ''}<button type="button" data-ap="${m.id}" title="Apagar para todos">${R.ic('trash-2', 'p')}</button></span>` : ''}</div>`;
  };
  const desenhar = async () => {
    const l = conv[st.com] || [];
    if (!st.com) { el.querySelector('.msg-grelha').classList.remove('com-conv'); fio.innerHTML = '<div class="vazio">Escolha uma conversa ou comece uma nova.</div>'; return; }
    const titulo = st.com === '#orientacoes' ? 'Orientações e Grupos' : nomeDe(st.com);
    const rascunho = (fio.querySelector('#ms-txt') || {}).value || '';
    el.querySelector('.msg-grelha').classList.add('com-conv');
    fio.innerHTML = `<h3 class="msg-cab"><button type="button" class="btn-icone so-movel" id="ms-voltar" title="Voltar às conversas">${R.ic('arrow-left')}</button>${R.esc(titulo)} ${st.com !== '#orientacoes' && ligado(st.com) ? '<span class="etiqueta verde">ligado</span>' : ''}<button type="button" class="btn-icone" id="ms-fundo" title="Fundo das conversas">${R.ic('palette')}</button></h3><div class="msg-bolhas">${l.map(bolha).join('') || '<div class="vazio">Escreva a primeira mensagem.</div>'}</div>
      ${st.com !== '#orientacoes' || R.pode('admin') ? `<form id="ms-resp" class="msg-resp wa"><div class="msg-pend" id="ms-pend"></div><div class="wa-barra"><div class="wa-caixa"><button type="button" class="wa-bt" id="ms-emo" title="Emojis">${R.ic('smile')}</button><button type="button" class="wa-bt" id="ms-clip" title="Anexar ficheiros (qualquer formato, até 25 MB cada)">${R.ic('paperclip')}</button><textarea id="ms-txt" rows="1" placeholder="Mensagem"></textarea><button type="button" class="wa-bt" id="ms-cam" title="Fotografar e enviar">${R.ic('camera')}</button></div><button class="wa-enviar prim" title="Enviar (Enter)">${R.ic('send')}</button></div><input type="file" id="ms-fic" multiple hidden data-sem-zona><input type="file" id="ms-camf" accept="image/*" capture="environment" hidden data-sem-zona></form>` : ''}`;
    const b = fio.querySelector('.msg-bolhas'); b.scrollTop = b.scrollHeight;
    const nl = l.filter(m => !m.lida).map(m => m.id);
    if (nl.length) { await R.api('/api/mensagens/lidas', { method: 'POST', corpo: { ids: nl } }).catch(() => { }); l.forEach(m => m.lida = true); R._msgs.naoLidas = Math.max(0, (R._msgs.naoLidas || 0) - nl.length); R.actualizarMensagens(); }
    b.querySelectorAll('[data-ver]').forEach(a => a.onclick = ev => { ev.preventDefault(); const [id, n] = a.dataset.ver.split('/'); const m = l.find(x => x.id === id); const ax = m && m.anexos[+n]; if (ax) R.verFicheiro('/api/mensagens/' + id + '/anexos/' + n, ax.nome, ax.tipo); });
    b.querySelectorAll('[data-ed]').forEach(x => x.onclick = async () => { const m = l.find(y => y.id === x.dataset.ed); const r = await R.modal({ titulo: 'Editar Mensagem', corpo: `<textarea id="me-t" rows="5" style="width:100%">${R.esc(m.texto || '')}</textarea><p class="mudo">Só é possível nos primeiros 15 minutos; fica a indicação «editada».</p>`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async mm => { await R.api('/api/mensagens/' + m.id + '/editar', { method: 'POST', corpo: { texto: mm.querySelector('#me-t').value } }); return true; } }] }); if (r) recarregar(); });
    b.querySelectorAll('[data-ap]').forEach(x => x.onclick = async () => { if (!await R.confirmar('Apagar esta mensagem para todos? O texto e os anexos desaparecem e fica a indicação «Esta mensagem foi apagada». Depois, se quiser, pode remover também essa indicação («Remover o rasto»).')) return; try { await R.api('/api/mensagens/' + x.dataset.ap + '/apagar', { method: 'POST' }); recarregar(); } catch (e) { R.erro(e); } });
    b.querySelectorAll('[data-rasto]').forEach(x => x.onclick = async () => { if (!await R.confirmar('Remover o rasto desta mensagem apagada? A indicação «Esta mensagem foi apagada» desaparece da conversa em todos os aparelhos (seus e dos destinatários).', 'Remover o Rasto', 'perigo', 'Remover')) return; try { await R.api('/api/mensagens/' + x.dataset.rasto + '/rasto', { method: 'POST' }); recarregar(); } catch (e) { R.erro(e); } });
    // 2.19.0: na Web, a imagem vem da nuvem (o motor troca o endereço por uma cópia decifrada); o primeiro
    // erro – do endereço original, antes da troca – era tomado como «não disponível». Agora só conta o
    // erro da cópia já trocada, ou a falta dela ao fim de 12 s (e há «Tentar de novo»).
    const semImg = im => { const s = document.createElement('small'); s.className = 'mudo'; s.innerHTML = '🖼 imagem ainda não chegou a este aparelho · <a href="#">Tentar de novo</a>'; const src = im.dataset.orig || im.getAttribute('src'); s.querySelector('a').onclick = e => { e.preventDefault(); const n = im.cloneNode(); n.src = src + (src.includes('?') ? '&' : '?') + 't=' + Date.now(); s.replaceWith(n); ligarImg(n); }; im.replaceWith(s); };
    const ligarImg = im => { im.dataset.orig = im.dataset.orig || im.getAttribute('src');
      im.addEventListener('error', () => { if (window.SGRH_WEB && !/^blob:/.test(im.src)) return; semImg(im); });
      if (window.SGRH_WEB) setTimeout(() => { if (im.isConnected && !/^blob:/.test(im.src) && !im.complete) semImg(im); else if (im.isConnected && !/^blob:/.test(im.src) && im.naturalWidth === 0) semImg(im); }, 12000); };
    b.querySelectorAll('img[data-ver]').forEach(ligarImg);
    R.aplicarFundoChat(b);
    const bv = fio.querySelector('#ms-voltar'); if (bv) bv.onclick = () => { st.com = ''; pintarLista(); desenhar(); el.querySelector('.msg-lista').scrollIntoView({ block: 'start' }); };
    const bf = fio.querySelector('#ms-fundo'); if (bf) bf.onclick = () => R.escolherFundoChat().then(() => R.aplicarFundoChat(fio.querySelector('.msg-bolhas')));
    const f = fio.querySelector('#ms-resp');
    if (!f) return;
    const t = f.querySelector('#ms-txt'); t.value = rascunho;
    const urlsPend = new Map(); const miniatura = a => { if (!/^image\//.test(a.type || '')) return ''; if (!urlsPend.has(a)) urlsPend.set(a, URL.createObjectURL(a)); return `<img src="${urlsPend.get(a)}" alt="">`; };
    const pintarPend = () => { f.querySelector('#ms-pend').innerHTML = pendentes.map((a, i) => `<span class="nm-chip ${/^image\//.test(a.type || '') ? 'com-img' : ''}">${miniatura(a) || R.ic(R.iconeFicheiro(a.name, a.type), 'p')} ${R.esc(a.name)} <small>${R.tamFicheiro(a.size)}</small><button type="button" data-tira="${i}">×</button></span>`).join(''); f.querySelectorAll('[data-tira]').forEach(x => x.onclick = () => { pendentes.splice(+x.dataset.tira, 1); pintarPend(); }); };
    const juntar = lista => { for (const fi of lista) { if (fi.size > 25 * 1048576) { R.aviso(`«${fi.name}» tem mais de 25 MB.`, 'erro'); continue; } if (pendentes.length >= 5) { R.aviso('No máximo 5 anexos por mensagem.', 'erro'); break; } pendentes.push(fi); } pintarPend(); };
    pintarPend();
    f.querySelector('#ms-clip').onclick = () => f.querySelector('#ms-fic').click();
    f.querySelector('#ms-fic').onchange = e => { juntar(e.target.files); e.target.value = ''; };
    f.querySelector('#ms-cam').onclick = ev => { ev.preventDefault(); R.menuCamaraMsg(ev.currentTarget, juntar); }; // 2.14.1 (pedido 49): fotografar ou digitalizar
    f.querySelector('#ms-camf').onchange = e => { juntar(e.target.files); e.target.value = ''; };
    const crescer = () => { const lin = parseFloat(getComputedStyle(t).lineHeight) || 21; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, lin * 6) + 'px'; }; t.addEventListener('input', crescer); // 2.14.2 (49): até 6 linhas, igual no computador e no telemóvel
    f.querySelector('#ms-emo').onclick = ev => R.painelEmojis(ev.currentTarget, em => { const p = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, p) + em + t.value.slice(t.selectionEnd ?? p); t.selectionStart = t.selectionEnd = p + em.length; });
    ['dragover', 'dragenter'].forEach(ev => f.addEventListener(ev, e => { e.preventDefault(); f.classList.add('arrastar'); }));
    ['dragleave', 'drop'].forEach(ev => f.addEventListener(ev, e => { e.preventDefault(); f.classList.remove('arrastar'); if (ev === 'drop' && e.dataTransfer.files.length) juntar(e.dataTransfer.files); }));
    t.addEventListener('paste', e => { const fs = Array.from(e.clipboardData.files || []); if (fs.length) { e.preventDefault(); juntar(fs); } });
    t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async e => {
      e.preventDefault(); const texto = t.value.trim(); if (!texto && !pendentes.length) return;
      const bt = f.querySelector('button.prim'); bt.disabled = true; bt.innerHTML = R.ic('loader', 'roda');
      try {
        const anexos = []; for (const a of pendentes) anexos.push({ nome: a.name, tipo: a.type, dados: await R.lerBase64(a) });
        const corpo = st.com === '#orientacoes' ? { todos: true, orientacao: true, texto, anexos } : { para: [st.com], texto, anexos };
        await R.api('/api/mensagens', { method: 'POST', corpo }); pendentes = []; t.value = ''; recarregar();
      } catch (er) { R.erro(er); bt.disabled = false; bt.innerHTML = R.ic('send'); }
    };
    crescer(); if (!matchMedia('(hover: none)').matches) t.focus();
  };
  const recarregar = R._redesenharMsgs = async () => { if (!R.$('#ms-fio')) { R._redesenharMsgs = null; return; } await R.carregarMensagens(); agrupar(); pintarLista(); await desenhar(); };
  R.$('#ms-nova').onclick = () => R.novaMensagem(uts, ligado).then(r => { if (Array.isArray(r)) { st.com = r.length === 1 ? r[0] : '#orientacoes'; recarregar(); } });
  const bo = R.$('#ms-ori'); if (bo) bo.onclick = async () => {
    const r = await R.modal({ titulo: 'Orientação a Todos os Utilizadores', largura: 'largo', corpo: `<div class="form"><div class="campo w6"><label>Assunto</label><input id="mo-ass"></div><div class="campo w6"><label>Orientação</label><textarea id="mo-txt" rows="7"></textarea></div></div><p class="mudo">Chega a todos os utilizadores activos, cifrada para cada um.</p>`,
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Enviar a Todos', cls: 'prim', acc: async m => await R.api('/api/mensagens', { method: 'POST', corpo: { todos: true, orientacao: true, assunto: m.querySelector('#mo-ass').value, texto: m.querySelector('#mo-txt').value } }) }] });
    if (r) { st.com = '#orientacoes'; recarregar(); }
  };
  pintarLista(); desenhar();
});
/* 2.14.1 (pedido 49) – menu da câmara nas mensagens: fotografar ou digitalizar (várias páginas, PDF) */
R.menuCamaraMsg = function (alvo, juntar) {
  const antigo = document.getElementById('msg-menu-cam');
  if (antigo) { antigo.remove(); return; }
  const m = document.createElement('div'); m.id = 'msg-menu-cam'; m.className = 'menu-pequeno'; m.setAttribute('role', 'menu');
  m.innerHTML = `<button type="button" data-a="foto">${R.ic('camera', 'p')} Fotografar e enviar</button><button type="button" data-a="digitalizar">${R.ic('scan-line', 'p')} Digitalizar documento (PDF)</button>`;
  document.body.appendChild(m);
  const r = alvo.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.max(8, r.top - m.offsetHeight - 6) + 'px';
  const fechar = e => { if (!m.contains(e.target) && !(alvo.contains(e.target))) { m.remove(); document.removeEventListener('pointerdown', fechar, true); } };
  setTimeout(() => document.addEventListener('pointerdown', fechar, true), 0);
  // 2.14.2 (82): correcção da câmara nas mensagens – o input #ms-camf está no formulário #ms-resp,
  // não dentro de .wa-caixa (antes: alvo.parentElement.querySelector devolvia null e nada acontecia)
  m.querySelector('[data-a="foto"]').onclick = () => { m.remove(); const camf = (alvo.closest('form') || document).querySelector('#ms-camf'); if (!camf) { R.aviso('A conversa fechou-se; abra de novo o menu da câmara.', 'aviso'); return; } camf.click(); };
  m.querySelector('[data-a="digitalizar"]').onclick = async () => { m.remove(); const f = await R.digitalizar({ nome: 'Digitalizacao' }); if (f) juntar([f]); };
};


/* 2.6 – Nova mensagem: destinatários em cartões (iniciais, cargo, ligado), pesquisa e selecção visual */
R.novaMensagem = function (uts, ligado) {
  const sel = new Set();
  return R.modal({ titulo: 'Nova Mensagem', largura: 'largo nova-msg',
    corpo: `<div class="nm-pesq">${R.ic('search', 'p')}<input id="nm-q" placeholder="Pesquisar pessoa…" autocomplete="off"><span class="nm-filtro"><label><input type="checkbox" id="nm-lig"> Só quem está ligado</label></span></div>
      <div id="nm-chips" class="nm-chips"></div>
      <div id="nm-grelha" class="nm-grelha"></div>
      <div class="form" style="margin-top:12px"><div class="campo w6"><label>Assunto (opcional)</label><input id="mn-ass"></div><div class="campo w6"><label>Mensagem</label><textarea id="mn-txt" rows="5" placeholder="Escreva aqui…"></textarea><span class="ajuda">${R.ic('lock', 'p')} Cifrada de ponta a ponta: só os destinatários a lêem.</span></div></div>`,
    aoAbrir: m => {
      const g = m.querySelector('#nm-grelha'), q = m.querySelector('#nm-q'), lig = m.querySelector('#nm-lig'), chips = m.querySelector('#nm-chips');
      const cor = t => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h},45%,42%)`; };
      const pintar = () => {
        const f = R.semAcento(q.value); const l = uts.filter(u => (!f || R.semAcento((u.nome || '') + ' ' + u.utilizador + ' ' + (u.cargo || '')).includes(f)) && (!lig.checked || ligado(u.utilizador)));
        g.innerHTML = l.map(u => `<button type="button" class="nm-cartao ${sel.has(u.utilizador) ? 'sel' : ''} ${u.temChave ? '' : 'sem'}" data-u="${R.esc(u.utilizador)}" ${u.temChave ? '' : 'title="Ainda não entrou na versão 2.5 ou mais recente"'}>
          <span class="nm-av" style="background:${cor(u.nome || u.utilizador)}">${R.iniciais(u.nome || u.utilizador)}${ligado(u.utilizador) ? '<i class="pres"></i>' : ''}</span>
          <span class="nm-t"><b>${R.esc(u.nome || u.utilizador)}</b><small>${R.esc(u.cargo || u.utilizador)}</small></span><span class="nm-ok">${R.ic('check', 'p')}</span></button>`).join('') || '<div class="vazio">Ninguém encontrado.</div>';
        chips.innerHTML = sel.size ? Array.from(sel).map(x => { const u = uts.find(y => y.utilizador === x) || {}; return `<span class="nm-chip">${R.esc(u.nome || x)}<button type="button" data-tirar="${R.esc(x)}">×</button></span>`; }).join('') : '<span class="mudo">Escolha um ou mais destinatários.</span>';
      };
      g.onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; const u = b.dataset.u; sel.has(u) ? sel.delete(u) : sel.add(u); pintar(); };
      chips.onclick = e => { const b = e.target.closest('[data-tirar]'); if (b) { sel.delete(b.dataset.tirar); pintar(); } };
      q.oninput = pintar; lig.onchange = pintar; pintar(); setTimeout(() => q.focus(), 50);
      m._sel = sel;
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Enviar', cls: 'prim', acc: async m => { const para = Array.from(m._sel || []); if (!para.length) { R.aviso('Escolha o destinatário.', 'erro'); return false; } const texto = m.querySelector('#mn-txt').value; if (!texto.trim()) { R.aviso('Escreva a mensagem.', 'erro'); return false; } const x = await R.api('/api/mensagens', { method: 'POST', corpo: { para, assunto: m.querySelector('#mn-ass').value, texto } }); if (x.semChave && x.semChave.length) R.aviso('Ainda sem a versão nova (não recebem): ' + x.semChave.join(', ')); return para; } }] });
};

/* 2.14 – G2: fundo das conversas (cor, padrão ou imagem própria) – guardado nas preferências da conta, igual em todos os aparelhos */
R.FUNDOS_CHAT = [['', 'Sem fundo'], ['#efeae2', 'Areia'], ['#dcefe4', 'Verde-claro'], ['#e3edf7', 'Azul-claro'], ['#f6e7ef', 'Rosa-claro'], ['#ece6f6', 'Lilás'], ['#1f2c34', 'Noite']];
R.aplicarFundoChat = function (el) {
  if (!el) return; const p = ((R.eu || {}).prefs || {}).fundoChat || {};
  el.classList.toggle('fundo-padrao', p.tipo === 'padrao'); el.classList.toggle('fundo-escuro', p.cor === '#1f2c34');
  el.style.backgroundColor = p.tipo === 'cor' || p.tipo === 'padrao' ? (p.cor || '#efeae2') : '';
  el.style.backgroundImage = p.tipo === 'imagem' && p.imagem ? `url("${p.imagem}")` : '';
  el.style.backgroundSize = p.tipo === 'imagem' ? 'cover' : ''; el.style.backgroundPosition = p.tipo === 'imagem' ? 'center' : '';
};
R.escolherFundoChat = async function () {
  const act = ((R.eu || {}).prefs || {}).fundoChat || {};
  let img = act.imagem || '';
  const r = await R.modal({ titulo: 'Fundo das Conversas', largura: 'estreito', corpo: `<p class="mudo" style="margin-top:0">Escolha uma cor, uma cor com padrão ou uma imagem sua. Fica na sua conta e aparece em todos os seus aparelhos.</p>
    <div class="fundo-opcoes">${R.FUNDOS_CHAT.map(([c, n]) => `<button type="button" class="fundo-op ${act.tipo !== 'imagem' && (act.cor || '') === c ? 'activa' : ''}" data-cor="${c}" title="${n}" style="background:${c || 'var(--sup)'}">${c ? '' : '∅'}</button>`).join('')}</div>
    <label style="display:flex;gap:6px;align-items:center;margin:10px 0"><input type="checkbox" id="fc-padrao" ${act.tipo === 'padrao' ? 'checked' : ''}> Com padrão discreto</label>
    <label class="btn" style="cursor:pointer">${R.ic('image')} Usar uma Imagem Minha<input type="file" id="fc-img" accept="image/*" hidden data-sem-zona></label> <span id="fc-nome" class="mudo">${img ? 'imagem escolhida' : ''}</span>`,
    aoAbrir: m => {
      let cor = act.cor || '';
      m.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { cor = b.dataset.cor; img = ''; m.querySelectorAll('[data-cor]').forEach(x => x.classList.toggle('activa', x === b)); m.querySelector('#fc-nome').textContent = ''; m._cor = cor; });
      m._cor = cor;
      m.querySelector('#fc-img').onchange = async e => { const fi = e.target.files[0]; if (!fi) return; try { const bmp = await createImageBitmap(fi); const lim = 900, k = Math.min(1, lim / Math.max(bmp.width, bmp.height)); const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); let q = 0.6; img = cv.toDataURL('image/jpeg', q); while (img.length > 150000 && q > 0.25) { q -= 0.1; img = cv.toDataURL('image/jpeg', q); } m.querySelector('#fc-nome').textContent = fi.name; m.querySelectorAll('[data-cor]').forEach(x => x.classList.remove('activa')); } catch (er) { R.aviso('Imagem ilegível.', 'erro'); } };
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Aplicar', cls: 'prim', acc: m => img ? { tipo: 'imagem', imagem: img } : m._cor ? { tipo: m.querySelector('#fc-padrao').checked ? 'padrao' : 'cor', cor: m._cor } : { tipo: '' } }] });
  if (!r || r === true) return;
  R.eu.prefs = Object.assign({}, R.eu.prefs, { fundoChat: r });
  try { await R.api('/api/eu/preferencias', { method: 'POST', corpo: { fundoChat: r } }); } catch (e) { R.erro(e); }
};

/* SGRH-Marávia 2.2 – bloqueio de ecrã, mostrar/ocultar palavra-passe e recorte de fotografias. Autor: Alberto Adélia Manhice */
'use strict';

/* ---------------- Bloqueio do ecrã ----------------
   O ecrã bloqueia ao fim de N minutos sem actividade (30 por omissão, configurável) ou quando o
   utilizador o pede (menu da sessão, botão do cadeado ou Ctrl+L). O servidor também marca a sessão
   como bloqueada: enquanto estiver, recusa qualquer pedido de dados (erro 423). */
R._ultimaActividade = Date.now();
R.minutosBloqueio = () => { const m = +(R.cfg && R.cfg.minutosBloqueio); return m >= 1 ? Math.min(m, 240) : 30; };
['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(ev => window.addEventListener(ev, () => { R._ultimaActividade = Date.now(); }, { passive: true, capture: true }));

R.bloquear = async function (motivo) {
  if (!R.eu || R._bloqueado) return;
  try { await R.api('/api/bloquear', { method: 'POST' }); } catch (e) { /* mostra o ecrã de qualquer forma */ }
  R.mostrarBloqueio(motivo);
};

R.mostrarBloqueio = function (motivo) {
  if (R._bloqueado) return; R._bloqueado = true;
  R.$$('.fundo-modal').forEach(m => m.classList.add('oculto-bloq'));
  const eu = R.eu || {};
  const d = document.createElement('div'); d.id = 'ecra-bloqueio'; d.className = 'ecra-bloqueio';
  d.innerHTML = `<form class="bloq-cartao" autocomplete="off">
     <img src="emblema.png" alt="" class="bloq-emb">
     <div class="bloq-foto">${R.fotoUtilizador ? R.fotoUtilizador(eu, 96) : ''}</div>
     <h2>${R.esc(eu.nome || eu.utilizador || '')}</h2>
     <p class="mudo">${R.ic('lock-keyhole', 'p')} ${R.esc(motivo || 'Sessão bloqueada')}. Introduza a sua palavra-passe para continuar.</p>
     <div class="campo"><label for="bq-s">Palavra-passe</label><input id="bq-s" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" required></div>
     <button class="btn prim" style="width:100%;justify-content:center;margin-top:14px;padding:11px">${R.ic('lock-keyhole', 'p')} Desbloquear</button>
     ${R._temPin ? '<button type="button" class="btn" id="bq-pin" style="width:100%;justify-content:center;margin-top:8px">Usar o PIN deste aparelho</button>' : ''}
     <button type="button" class="btn" id="bq-sair" style="width:100%;justify-content:center;margin-top:8px">Terminar sessão e entrar com outra conta</button>
     <small class="mudo bloq-hora" id="bq-hora"></small></form>`;
  document.body.appendChild(d);
  const hora = () => { const h = R.$('#bq-hora'); if (h) h.textContent = R.dataHoraExtenso(new Date()); };
  hora(); R._relogioBloq = setInterval(hora, 20000);
  setTimeout(() => { const i = R.$('#bq-s'); i && i.focus(); }, 60);
  d.querySelector('form').onsubmit = async ev => {
    ev.preventDefault();
    const inp = R.$('#bq-s');
    try {
      const r = await fetch('/api/desbloquear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(R._bqPin ? { pin: inp.value } : { senha: inp.value }) }); // 2.15.2: PIN deste aparelho
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) { R._aoDesbloquear = null; R.removerBloqueio(); return R.mostrarEntrada('A sua sessão expirou. Entre novamente.'); }
      if (!r.ok) {
        // 2.14.8 (revisão): só um «não» real do programa diz «incorrecta»; qualquer outra falha
        // (rede, servidor ocupado, resposta não-JSON) é mostrada como o que é, para não fingir
        // que a palavra-passe estava errada.
        if (r.status === 403) { if (/PIN foi desactivado/.test(j.erro || '')) R._temPin = false; throw new Error(j.erro || 'Palavra-passe incorrecta.'); }
        throw new Error(j.erro || ('Não foi possível desbloquear agora (erro ' + r.status + '). Tente de novo dentro de instantes.'));
      }
      R.removerBloqueio();
      R.aviso('Sessão desbloqueada.', 'ok');
    } catch (e) { R.aviso(e.message, 'erro'); if (!/incorrect[ao]|desbloquear agora/.test(e.message)) { inp.value = ''; } inp.focus(); d.querySelector('.bloq-cartao').classList.add('abanar'); setTimeout(() => d.querySelector('.bloq-cartao').classList.remove('abanar'), 500); }
  };
  R._bqPin = false;
  const bp = R.$('#bq-pin'); if (bp) bp.onclick = () => { R._bqPin = !R._bqPin; const i = R.$('#bq-s'); i.value = ''; i.setAttribute('inputmode', R._bqPin ? 'numeric' : 'text'); i.setAttribute('autocomplete', R._bqPin ? 'off' : 'current-password'); d.querySelector('label[for=bq-s]').textContent = R._bqPin ? 'PIN' : 'Palavra-passe'; bp.textContent = R._bqPin ? 'Usar a palavra-passe' : 'Usar o PIN deste aparelho'; i.focus(); };
  R.$('#bq-sair').onclick = async () => { R._aoDesbloquear = null; await fetch('/api/sair', { method: 'POST' }).catch(() => { }); R.removerBloqueio(); R.eu = null; R.mostrarEntrada(); };
};
R.removerBloqueio = function () {
  R._bloqueado = false; R._ultimaActividade = Date.now(); clearInterval(R._relogioBloq);
  const d = R.$('#ecra-bloqueio'); if (d) d.remove();
  R.$$('.oculto-bloq').forEach(m => m.classList.remove('oculto-bloq'));
  if (R._aoDesbloquear) { const f = R._aoDesbloquear; R._aoDesbloquear = null; f(); }
};
setInterval(() => {
  if (!R.eu || R._bloqueado || R.$('#app').classList.contains('oculto')) return;
  if (Date.now() - R._ultimaActividade > R.minutosBloqueio() * 60000) R.bloquear('Bloqueada por inactividade (' + R.minutosBloqueio() + ' minutos)');
}, 15000);
window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'l' || e.key === 'L') && R.eu && !R.$('#app').classList.contains('oculto')) { e.preventDefault(); R.bloquear('Bloqueada pelo utilizador'); }
});

/* ---------------- Mostrar / ocultar a palavra-passe ---------------- */
R.olhoPalavraPasse = function (raiz) {
  (raiz || document).querySelectorAll('input[type="password"]:not([data-olho])').forEach(inp => {
    inp.dataset.olho = '1';
    const env = document.createElement('span'); env.className = 'campo-pp';
    inp.parentNode.insertBefore(env, inp); env.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'olho'; b.tabIndex = -1; b.title = 'Mostrar a palavra-passe';
    b.innerHTML = R.ic('eye'); env.appendChild(b);
    b.onclick = () => { const ver = inp.type === 'password'; inp.type = ver ? 'text' : 'password'; b.innerHTML = R.ic(ver ? 'eye-off' : 'eye'); b.title = ver ? 'Ocultar a palavra-passe' : 'Mostrar a palavra-passe'; inp.focus(); };
  });
};
new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length)) R.olhoPalavraPasse(); }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------------- Recorte e enquadramento de fotografias ----------------
   Ao carregar uma fotografia de perfil abre-se um editor: arrastar para posicionar, roda do rato ou
   barra para ampliar, rodar 90°. O resultado é um quadrado JPEG (lado indicado). */
R.recortarImagem = function (ficheiro, lado = 600) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(ficheiro); const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler a imagem (use JPG ou PNG).')); };
    img.onload = () => {
      const V = 320; // lado da janela de recorte (px)
      let rot = 0, zoom = 1, ox = 0, oy = 0;
      const dims = () => rot % 180 ? [img.height, img.width] : [img.width, img.height];
      const base = () => { const [w, h] = dims(); return V / Math.min(w, h); };
      const limitar = () => { const [w, h] = dims(); const e = base() * zoom; const mx = Math.max(0, (w * e - V) / 2), my = Math.max(0, (h * e - V) / 2); ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy)); };
      const desenhar = (cv, L) => {
        const g = cv.getContext('2d'); const k = L / V; const e = base() * zoom * k;
        g.fillStyle = '#fff'; g.fillRect(0, 0, L, L);
        g.save(); g.translate(L / 2 + ox * k, L / 2 + oy * k); g.rotate(rot * Math.PI / 180); g.scale(e, e); g.drawImage(img, -img.width / 2, -img.height / 2); g.restore();
      };
      R.modal({
        titulo: 'Ajustar a fotografia', largura: 'estreito',
        corpo: `<p class="mudo" style="margin-top:0">Arraste a imagem para a posicionar e use a barra (ou a roda do rato) para ampliar. O círculo mostra como aparecerá no perfil.</p>
          <div class="recorte"><canvas width="${V}" height="${V}" id="rc-cv"></canvas><div class="recorte-mascara"></div></div>
          <div style="display:flex;align-items:center;gap:10px;margin-top:12px">${R.ic('zoom-out', 'p')}<input type="range" id="rc-z" min="1" max="4" step="0.01" value="1" style="flex:1">${R.ic('zoom-in', 'p')}<button type="button" class="btn peq" id="rc-r" title="Rodar 90°">${R.ic('refresh-cw', 'p')} Rodar</button></div>`,
        aoAbrir: m => {
          const cv = m.querySelector('#rc-cv'); const z = m.querySelector('#rc-z');
          const red = () => { limitar(); desenhar(cv, V); };
          red();
          let arr = null;
          cv.onpointerdown = e => { arr = { x: e.clientX, y: e.clientY, ox, oy }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; };
          cv.onpointermove = e => { if (!arr) return; ox = arr.ox + e.clientX - arr.x; oy = arr.oy + e.clientY - arr.y; red(); };
          cv.onpointerup = cv.onpointercancel = () => { arr = null; cv.style.cursor = 'grab'; };
          cv.onwheel = e => { e.preventDefault(); zoom = Math.max(1, Math.min(4, zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); z.value = zoom; red(); };
          z.oninput = () => { zoom = +z.value; red(); };
          m.querySelector('#rc-r').onclick = () => { rot = (rot + 90) % 360; red(); };
        },
        botoes: [{ l: 'Cancelar', v: null }, { l: 'Usar Fotografia', cls: 'prim', v: 'ok' }]
      }).then(r => {
        if (r !== 'ok') { URL.revokeObjectURL(url); const e = new Error(''); e.cancelado = true; return reject(e); }
        const L = Math.min(lado, Math.round(Math.min(...dims()) / zoom)) || lado;
        const out = document.createElement('canvas'); out.width = out.height = Math.max(200, L);
        desenhar(out, out.width);
        out.toBlob(b => { URL.revokeObjectURL(url); b ? resolve(new File([b], 'fotografia.jpg', { type: 'image/jpeg' })) : reject(new Error('Imagem inválida')); }, 'image/jpeg', 0.9);
      });
    };
    img.src = url;
  });
};
/* As fotografias de perfil (funcionário e utilizador) passam sempre pelo editor de recorte */
R.redimensionarImagem = (ficheiro, lado = 600) => R.recortarImagem(ficheiro, lado);

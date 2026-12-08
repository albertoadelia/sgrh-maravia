/* SGRH-Marávia 2.17.0 – plano de fecho (8/12/2026).
   Skills: ui-ux-pro-max (formulários: rótulo visível, erro junto do campo, colar permitido, alvos ≥44 px,
   datas no formato local), unslop (menos texto solto, um acento de cor, espaçamento regular),
   emil-design-eng (movimento curto, com propósito, desligado com «reduzir movimento»).
   1. Ecrã de entrada compacto: data por extenso com maiúsculas («Terça-feira, 8 de Dezembro de 2026»),
      exemplo «ex.: john.doe», um só olho, «Esqueceu?» junto da palavra-passe (pedido aos Administradores).
   2. Portal do Funcionário com a data em dd/mm/aaaa (o resto do programa já usa dd/mm/aaaa desde a 2.6).
   3. Sincronização com separadores como os da Configuração; «Acesso e Portal» passou para lá.
   4. Actualização em segundo plano, num cartão no canto; reinicia só quando a pessoa escolher.
   5. Pedidos de reposição da palavra-passe: aviso aos Administradores e lista em Utilizadores. */
'use strict';
(function () {
  if (!window.R) return;
  const WEB = () => !!window.SGRH_WEB;
  const reduzir = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- datas por extenso, com maiúsculas (norma em uso na Repartição) ---------------- */
  const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  R.dataPorExtenso = (d = new Date()) => `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;

  /* ---------------- 1. ecrã de entrada ---------------- */
  const pedirReposicao = async () => {
    const u0 = (document.getElementById('e-u') || {}).value || '';
    if (WEB()) {
      // na Web não há servidor a quem pedir sem sessão: mostram-se os contactos da Repartição e prepara-se a mensagem
      let c = {}; try { c = await fetch('contactos-publicos.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}); } catch (e) { }
      const texto = `Bom dia. Esqueci a palavra-passe do SGRH-Marávia. O meu utilizador é: ${u0 || '(escreva aqui)'}. Peço que a reponham. Obrigado.`;
      const mail = c.email ? `mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent('SGRH-Marávia: repor a palavra-passe')}&body=${encodeURIComponent(texto)}` : '';
      await R.modal({ titulo: 'Esqueceu a palavra-passe?', largura: 'estreito',
        corpo: `<p style="margin-top:0">Só um Administrador do SGRH pode repor a palavra-passe. Envie-lhe este pedido:</p>
          <div class="caixa-info" style="white-space:pre-wrap" id="rep-txt">${R.esc(texto)}</div>
          ${c.telefone || c.email ? `<p class="mudo">Contactos da Repartição: ${[c.telefone, c.email].filter(Boolean).map(R.esc).join(' · ')}</p>` : '<p class="mudo">Fale com a Repartição de Recursos Humanos.</p>'}`,
        botoes: [{ l: 'Fechar', v: null }, { l: 'Copiar o Pedido', acc: () => { try { navigator.clipboard.writeText(texto); R.aviso('Pedido copiado.', 'ok'); } catch (e) { } return false; } }].concat(mail ? [{ l: 'Enviar por E-mail', cls: 'prim', acc: () => { location.href = mail; return null; } }] : []) });
      return;
    }
    const r = await R.modal({ titulo: 'Esqueceu a palavra-passe?', largura: 'estreito',
      corpo: `<p class="mudo" style="margin-top:0">O pedido chega a todos os Administradores que podem repor a palavra-passe. Nada muda na sua conta até um deles a repor.</p>` +
        R.form([{ k: 'utilizador', l: 'O seu utilizador', req: true, w: 6 }, { k: 'contacto', l: 'Como o contactar (telefone ou e-mail)', w: 6 }, { k: 'nota', l: 'Nota (opcional)', t: 'textarea', linhas: 2, w: 6 }], { utilizador: u0 }),
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Enviar o Pedido', cls: 'prim', acc: m => R.validarForm(m) ? R.lerForm(m) : false }] });
    if (!r) return;
    try { const o = await R.api('/api/senha/esqueci', { method: 'POST', corpo: r }); R.aviso(o.mensagem || 'Pedido enviado.', 'ok'); }
    catch (e) { R.aviso(e.message, 'erro'); }
  };
  R.pedirReposicaoSenha = pedirReposicao;

  const compactarEntrada = () => {
    const e = document.getElementById('ecra-entrada'); if (!e || e.classList.contains('oculto')) return;
    const f = e.querySelector('#f-entrar'); if (!f || f.dataset.v2170 || !f.dataset.v216) return;
    f.dataset.v2170 = '1';
    const dt = f.querySelector('.ent-data'); if (dt) dt.textContent = R.dataPorExtenso();
    const u = f.querySelector('#e-u'); if (u) u.setAttribute('placeholder', 'ex.: john.doe');
    const s = f.querySelector('#e-s');
    if (s) {
      const l = s.closest('.campo') && s.closest('.campo').querySelector('label');
      if (l && !l.querySelector('.ent-esqueci')) {
        const a = document.createElement('button'); a.type = 'button'; a.className = 'ent-esqueci'; a.textContent = 'Esqueceu?';
        a.setAttribute('aria-label', 'Esqueceu a palavra-passe? Pedir ao Administrador para a repor');
        a.onclick = ev => { ev.preventDefault(); pedirReposicao(); };
        l.appendChild(a);
      }
    }
    // o rodapé antigo («Esqueceu a palavra-passe? Peça…») sai: o atalho está junto do campo
    f.querySelectorAll(':scope > .rodape').forEach(x => { if (/Esqueceu a palavra-passe/.test(x.textContent)) x.remove(); });
  };
  new MutationObserver(() => compactarEntrada()).observe(document.documentElement, { childList: true, subtree: true });

  /* 2. as datas do programa já são dd/mm/aaaa desde a 2.6 (datas.js); o Portal passa a ter o mesmo (portal.js) */

  /* ---------------- 3. Sincronização: separadores como os da Configuração ---------------- */
  const SEPS = [['estado', 'activity', 'Estado'], ['ligacao', 'link', 'Ligação'], ['actualizacoes', 'download', 'Actualizações'], ['acesso', 'shield-check', 'Acesso e Portal'], ['ajuda', 'circle-help', 'Ajuda']];
  R.envolverRota && R.envolverRota('/sincronizacao', el => {
    const velha = el.querySelector('.sy-seps'); if (!velha || el.querySelector('#sy-tabs')) return;
    // separador novo: «Acesso e Portal» (só o Administrador máximo; o cartão vem da antiga Configuração)
    if (R.pode('maximo') && !el.querySelector('#sy-tab-acesso')) {
      const d = document.createElement('div'); d.id = 'sy-tab-acesso'; d.className = 'oculto';
      const ajuda = el.querySelector('#sy-tab-ajuda'); ajuda ? ajuda.parentNode.insertBefore(d, ajuda) : el.appendChild(d);
      R.cartaoAcessoPortal && R.cartaoAcessoPortal(el, d);
    }
    const bar = document.createElement('div'); bar.id = 'sy-tabs'; bar.className = 'separadores cf-tabs sy-tabs'; bar.setAttribute('role', 'tablist');
    bar.innerHTML = SEPS.filter(([k]) => el.querySelector('#sy-tab-' + k)).map(([k, ic, t]) => `<a data-sy="${k}" role="tab" tabindex="0">${R.ic(ic, 'p')} ${t}</a>`).join('');
    velha.replaceWith(bar); R.iconizar && R.iconizar(bar);
    const mostrar = k => {
      SEPS.forEach(([t]) => { const d = el.querySelector('#sy-tab-' + t); if (d) d.classList.toggle('oculto', t !== k); });
      bar.querySelectorAll('[data-sy]').forEach(a => { const on = a.dataset.sy === k; a.classList.toggle('activo', on); a.classList.toggle('prim', on); a.setAttribute('aria-selected', on ? 'true' : 'false'); });
      R._sySep = k;
    };
    bar.querySelectorAll('[data-sy]').forEach(a => { a.onclick = () => mostrar(a.dataset.sy); a.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); mostrar(a.dataset.sy); } }; });
    mostrar(R._sySep && el.querySelector('#sy-tab-' + R._sySep) ? R._sySep : 'estado');
  });

  /* ---------------- 4. actualização em segundo plano, num cartão no canto ---------------- */
  R.instalarActualizacao = async function (e) {
    if (document.querySelector('.act-canto')) return;
    const c = document.createElement('div'); c.className = 'act-canto descarrega'; c.setAttribute('role', 'status'); c.setAttribute('aria-live', 'polite');
    c.innerHTML = `<span class="act-ic">${R.ic('download', 'p')}</span><b>A descarregar a versão ${R.esc(e.versao)}</b><button type="button" class="act-x" title="Esconder (continua em segundo plano)" aria-label="Esconder">${R.ic('x', 'p')}</button><small id="act-c-t">A ligar à nuvem da Repartição…</small><div class="act-barra"><i id="act-c-b"></i></div><div class="act-accoes oculto" id="act-c-a"></div>`;
    document.body.appendChild(c); R.iconizar && R.iconizar(c);
    const fechar = () => { if (reduzir()) return c.remove(); c.classList.add('sai'); setTimeout(() => c.remove(), 220); };
    c.querySelector('.act-x').onclick = () => { c.style.display = 'none'; R.aviso('A actualização continua em segundo plano. Avisamos quando estiver pronta.', 'info'); };
    let fim = false, vista = 0;
    const pinta = async () => {
      if (fim || !c.isConnected) return;
      try {
        const p = await fetch('/api/actualizacao/progresso').then(x => x.json());
        if (p.total) {
          vista = Math.max(vista, Math.min(99, Math.round(100 * p.feito / p.total)));
          const vel = p.segundos > 1 ? p.feito / p.segundos : 0;
          c.querySelector('#act-c-b').style.width = vista + '%';
          c.querySelector('#act-c-t').textContent = `${vista}% · ${R.num(p.feito / 1048576, 1)} de ${R.num(p.total / 1048576, 1)} MB${vel && vista < 99 ? ' · faltam cerca de ' + R.fmtTempo((p.total - p.feito) / vel) : ''}`;
        }
      } catch (er) { }
      setTimeout(pinta, 800);
    };
    pinta();
    try {
      const res = await R.api('/api/actualizacao/instalar?adiar=1', { method: 'POST' });
      fim = true;
      c.style.display = ''; c.classList.remove('descarrega'); c.classList.add('pronta');
      c.querySelector('.act-ic').innerHTML = R.ic('check', 'p'); c.querySelector('b').textContent = `Versão ${e.versao} pronta`;
      c.querySelector('#act-c-b').style.width = '100%';
      c.querySelector('#act-c-t').textContent = res && res.aoFechar ? 'O Windows estava a usar o programa: a versão nova entra quando fechar e abrir de novo.' : 'Assinatura e SHA-256 conferidos. Reinicie quando lhe der jeito: o que estiver a gravar termina primeiro.';
      const ac = c.querySelector('#act-c-a'); ac.classList.remove('oculto');
      ac.innerHTML = res && res.aoFechar ? '<button type="button" class="btn peq" data-a="ok">Entendido</button>' : '<button type="button" class="btn peq" data-a="depois">No Fecho do Programa</button><button type="button" class="btn peq prim" data-a="agora">Reiniciar Agora</button>';
      R.iconizar && R.iconizar(c);
      if (R.tocarSom) { try { R.tocarSom('suave'); } catch (er) { } }
      ac.onclick = async ev => {
        const a = ev.target.closest('[data-a]'); if (!a) return;
        if (a.dataset.a !== 'agora') { fechar(); if (a.dataset.a === 'depois') R.aviso('A versão ' + e.versao + ' entra quando fechar e voltar a abrir o programa.', 'info'); return; }
        a.disabled = true; c.querySelector('#act-c-t').textContent = 'A terminar o que está a ser gravado e a reiniciar…';
        try { await Promise.race([R.api('/api/sync/agora', { method: 'POST' }), new Promise(ok => setTimeout(ok, 8000))]); } catch (er) { }
        try { await R.api('/api/actualizacao/reiniciar', { method: 'POST' }); } catch (er) { R.erro(er); a.disabled = false; return; }
        for (let i = 0; i < 60; i++) {
          await new Promise(ok => setTimeout(ok, 1000));
          try { const st = await fetch('/api/estado').then(x => x.json()); if (st.versao === e.versao) { location.reload(); return; } } catch (er) { }
        }
        c.querySelector('#act-c-t').textContent = 'O programa demorou a reiniciar. Feche esta janela e abra o SGRH-Marávia de novo.';
      };
    } catch (er) {
      fim = true; c.style.display = ''; c.classList.remove('descarrega');
      c.querySelector('.act-ic').innerHTML = R.ic('triangle-alert', 'p'); c.querySelector('b').textContent = 'A actualização não terminou';
      c.querySelector('#act-c-t').textContent = er.message; R.iconizar && R.iconizar(c);
      setTimeout(fechar, 12000);
    }
  };

  /* ---------------- 5. pedidos de reposição da palavra-passe (Administradores) ---------------- */
  const lerPedidos = async () => { try { const o = await R.api('/api/senha/pedidos'); return (o.pedidos || []).filter(p => p.estado === 'pendente'); } catch (e) { return []; } };
  const depoisAnt = R.depoisDeEntrar;
  R.depoisDeEntrar = function () {
    const r = depoisAnt && depoisAnt.apply(this, arguments);
    if (!WEB() && R.eu && R.eu.perfil === 'Administrador') setTimeout(async () => {
      const l = await lerPedidos();
      if (l.length) R.aviso(`${l.length} pedido(s) para repor a palavra-passe (${l.slice(0, 3).map(p => p.utilizador).join(', ')}${l.length > 3 ? '…' : ''}). Veja em Utilizadores.`, 'aviso');
    }, 2500);
    return r;
  };
  R.envolverRota && R.envolverRota('/utilizadores', async el => {
    if (WEB() || !R.eu || R.eu.perfil !== 'Administrador' || el.querySelector('#rep-pedidos')) return;
    const l = await lerPedidos(); if (!l.length || el.querySelector('#rep-pedidos')) return;
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'rep-pedidos';
    const pinta = lst => {
      c.innerHTML = `<h3>${R.ic('key-round', 'p')} Pedidos para Repor a Palavra-passe</h3><p class="mudo" style="margin-top:0">Feitos no ecrã de entrada («Esqueceu?»). Confirme a identidade da pessoa antes de repor; depois marque o pedido como tratado.</p>
        <div class="tabela-env"><table class="simples"><thead><tr><th>Quando</th><th>Utilizador</th><th>Contacto</th><th>Nota</th><th></th></tr></thead><tbody>${lst.map(p => `<tr><td>${R.esc(R.fdh ? R.fdh(p.criado) : p.criado)}</td><td><b>${R.esc(p.utilizador)}</b>${p.existe ? '' : ' <span class="etiqueta lar">sem conta</span>'}</td><td>${R.esc(p.contacto || '—')}</td><td>${R.esc(p.nota || '')}</td><td><button type="button" class="btn peq" data-trat="${R.esc(p.id)}">Marcar como Tratado</button></td></tr>`).join('')}</tbody></table></div>`;
      R.iconizar && R.iconizar(c);
    };
    pinta(l); el.insertBefore(c, el.querySelector('.cartao') || null);
    c.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-trat]'); if (!b) return;
      try { await R.api('/api/senha/pedidos/tratar', { method: 'POST', corpo: { id: b.dataset.trat } }); const n = await lerPedidos(); n.length ? pinta(n) : c.remove(); R.aviso('Pedido marcado como tratado.', 'ok'); }
      catch (e) { R.aviso(e.message, 'erro'); }
    });
  });
})();

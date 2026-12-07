/* SGRH-Marávia 2.15.1 – Fase 1 do plano (aparência, menus, telemóvel, «Sobre», Assistente)
 *  1.3 o botão da paleta no topo abre o MESMO menu de tema das Preferências (antes abria outra janela)
 *  1.6 um só «Sobre»: Visão, Missão, Valores, finalidade, instituição e contactos (preenchidos pelo
 *      Administrador), contactos do desenvolvedor, Política de Privacidade e Termos de Serviço
 *  1.9 botão do Assistente movível para cima e para baixo, sempre do lado direito; posição guardada
 *  4.8 ligações à Política de Privacidade e aos Termos no ecrã de entrada
 * Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  const R = window.R; if (!R) return;

  /* ---------------- 1.6 Sobre ---------------- */
  R.DESENVOLVEDOR = {
    nome: 'Alberto Adélia Manhice',
    redes: [
      ['message-circle', 'WhatsApp', '+258 84 717 0060', 'https://wa.me/258847170060'],
      ['globe', 'Facebook', 'albertoadelia', 'https://web.facebook.com/albertoadelia'],
      ['image', 'Instagram', '@albertoadelia', 'https://www.instagram.com/albertoadelia/'],
      ['at-sign', 'Threads', '@albertoadelia', 'https://www.threads.com/@albertoadelia'],
      ['code', 'GitHub', 'albertoadelia', 'https://github.com/albertoadelia']
    ]
  };
  R.SOBRE_TEXTOS = {
    visao: 'Ser a referência em Moçambique de uma gestão de recursos humanos da Educação totalmente digital, transparente e segura, em que cada funcionário conhece o estado do seu processo e cada decisão de carreira se apoia em dados certos e na lei.',
    missao: 'Dar à direcção e às escolas informação do pessoal rigorosa, actual e segura, no computador de quem trabalha, com e sem Internet.',
    valores: [
      ['Legalidade', 'cada regra cita a lei que a sustenta (EGFAE, REGFAE, SIGEDAP).'],
      ['Transparência', 'tudo o que se faz fica registado e pode ser explicado.'],
      ['Confidencialidade', 'cada pessoa vê só o que precisa para o seu trabalho.'],
      ['Rigor', 'dados conferidos, sem duplicações nem números inventados.'],
      ['Serviço ao Funcionário', 'menos filas e menos papel; respostas mais rápidas.'],
      ['Inclusão', 'funciona no computador e no telemóvel, com e sem Internet.'],
      ['Melhoria Contínua', 'o sistema cresce com as sugestões de quem o usa.']
    ]
  };
  const ligacao = (href, conteudo) => `<a href="${R.esc(href)}" target="_blank" rel="noopener noreferrer">${conteudo}</a>`;
  R.contactosInstituicao = () => {
    const c = (R.cfg && R.cfg.contactos) || {}, out = [];
    if (c.telefone) out.push([ 'phone', 'Telefone', c.telefone, 'tel:' + String(c.telefone).replace(/[^0-9+]/g, '') ]);
    if (c.whatsapp) out.push([ 'message-circle', 'WhatsApp', c.whatsapp, 'https://wa.me/' + String(c.whatsapp).replace(/[^0-9]/g, '') ]);
    if (c.email) out.push([ 'mail', 'Correio electrónico', c.email, 'mailto:' + c.email ]);
    if (c.facebook) out.push([ 'globe', 'Facebook', c.facebook.replace(/^https?:\/\/(www\.|web\.)?facebook\.com\//, ''), /^https?:/.test(c.facebook) ? c.facebook : 'https://web.facebook.com/' + c.facebook ]);
    if (c.site) out.push([ 'globe', 'Página', c.site.replace(/^https?:\/\//, ''), /^https?:/.test(c.site) ? c.site : 'https://' + c.site ]);
    if (c.endereco) out.push([ 'map-pin', 'Endereço', c.endereco, '' ]);
    return out;
  };
  const listaContactos = l => `<ul class="sobre-cont">${l.map(([ic, n, v, h]) => `<li>${R.ic(ic, 'p')}<span class="mudo">${R.esc(n)}</span> ${h ? ligacao(h, R.esc(v)) : R.esc(v)}</li>`).join('')}</ul>`;
  R.sobreMaravia = function () {
    const inst = (R.cfg && R.cfg.instituicao) || {}, T = R.SOBRE_TEXTOS, ci = R.contactosInstituicao();
    const corpo = `<div class="sobre">
      <p style="margin-top:0"><b>SGRH-Marávia</b> — Sistema de Gestão de Recursos Humanos do ${R.esc(inst.nome || 'Serviço Distrital de Educação, Juventude e Tecnologia (SDEJT) de Marávia')}, província de Tete, Moçambique. Versão ${R.esc(R.versao)}${window.SGRH_WEB ? ' (versão Web)' : ''}.</p>
      <h4>${R.ic('telescope', 'p')} Visão</h4><p>${R.esc(T.visao)}</p>
      <h4>${R.ic('target', 'p')} Missão</h4><p>${R.esc(T.missao)}</p>
      <h4>${R.ic('heart-handshake', 'p')} Valores</h4><ul class="sobre-valores">${T.valores.map(([n, d]) => `<li><b>${R.esc(n)}:</b> ${R.esc(d)}</li>`).join('')}</ul>
      <h4>${R.ic('info', 'p')} Finalidade</h4><p>Cadastro do pessoal docente e não docente, carreira, assiduidade, remunerações, processo individual e documentos oficiais, com os dados no computador da repartição e sincronização entre computadores e a versão Web — mesmo sem Internet.</p>
      <h4>${R.ic('building-2', 'p')} Contactos da Instituição</h4>${ci.length ? listaContactos(ci) : `<p class="mudo">${R.pode && R.pode('admin') ? 'Ainda não preenchidos: Configuração › Instituição › «Sobre e Contactos».' : 'Ainda não preenchidos pelo Administrador.'}</p>`}
      <h4>${R.ic('code', 'p')} Desenvolvimento</h4><p style="margin:0 0 6px">Autor e programação: <b>${R.esc(R.DESENVOLVEDOR.nome)}</b>. Para levar o sistema a outra instituição, pedir uma adaptação ou um sistema semelhante:</p>${listaContactos(R.DESENVOLVEDOR.redes)}
      <p class="sobre-pol">${ligacao('privacidade.html', R.ic('shield-check', 'p') + ' Política de Privacidade')} · ${ligacao('termos.html', R.ic('file-text', 'p') + ' Termos de Serviço')}</p>
      <p class="mudo" style="font-size:12px">Bibliotecas gratuitas embutidas (Chart.js, ExcelJS, JSZip, Leaflet, PDF.js, SheetJS, Tesseract.js) – nomes, versões e licenças no SBOM.txt; janela própria com Wails (MIT); ícones Lucide (ISC).</p></div>`;
    return R.modal({ titulo: 'Sobre o SGRH-Marávia', largura: 'estreito', corpo, botoes: [{ l: 'Fechar', v: null }, { l: 'O Que Há de Novo', acc: () => setTimeout(() => R.mostrarNovidades && R.mostrarNovidades(), 60) }] });
  };

  // Configuração: o antigo cartão «Sobre» passa a «Sobre e Contactos», onde o Administrador preenche
  // os contactos da instituição e o responsável pelos dados (usado na Política de Privacidade).
  const CAMPOS_CONT = [['telefone', 'Telefone'], ['whatsapp', 'WhatsApp (com o indicativo, ex.: +258 84…)'], ['email', 'Correio electrónico'], ['facebook', 'Facebook (endereço ou nome da página)'], ['site', 'Página na Internet'], ['endereco', 'Endereço'], ['responsavelDados', 'Responsável pelos dados (cargo e nome)'], ['responsavelContacto', 'Contacto do responsável pelos dados']];
  R.envolverRota && R.envolverRota('/configuracao', el => {
    if (!R.pode('admin')) return;
    const velho = Array.from(el.querySelectorAll('.cartao')).find(c => ((c.querySelector('h3') || {}).textContent || '').trim() === 'Sobre');
    if (!velho || velho.dataset.v2151) return;
    velho.dataset.v2151 = '1';
    const c = (R.cfg && R.cfg.contactos) || {};
    velho.innerHTML = `<h3>${R.ic('info', 'p')} Sobre e Contactos da Instituição</h3><p class="mudo" style="margin-top:0">Aparecem no «Sobre» (para todos), na Política de Privacidade e nos Termos de Serviço públicos. Deixe em branco o que não existir.</p>
      <div class="form">${CAMPOS_CONT.map(([k, l]) => `<div class="campo w3"><label>${R.esc(l)}</label><input data-ct="${k}" value="${R.esc(c[k] || '')}" maxlength="160"></div>`).join('')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn prim" id="ct-gravar">${R.ic('save', 'p')} Gravar Contactos</button><button class="btn" id="ct-ver">${R.ic('eye', 'p')} Ver o «Sobre»</button></div>`;
    R.iconizar && R.iconizar(velho);
    velho.querySelector('#ct-ver').onclick = () => R.sobreMaravia();
    velho.querySelector('#ct-gravar').onclick = async () => {
      const novo = {}; velho.querySelectorAll('[data-ct]').forEach(i => { const v = i.value.trim(); if (v) novo[i.dataset.ct] = v; });
      try { await R.gravarConfig(Object.assign({}, R.cfg, { contactos: novo })); } catch (e) { R.erro ? R.erro(e) : R.aviso(e.message, 'erro'); }
    };
  });

  /* ---------------- 1.3 botão da paleta = menu de tema das Preferências ---------------- */
  const ligarTema = () => { const bt = document.getElementById('btn-tema'); if (bt) bt.title = 'Tema e preferências'; };
  document.addEventListener('click', e => {
    const bt = e.target.closest && e.target.closest('#btn-tema'); if (!bt) return;
    e.stopImmediatePropagation(); e.preventDefault();
    try { sessionStorage.setItem('sgrh-mu-grupo', 'mu-g-prefs'); } catch (er) { }
    R.menuUtilizador ? R.menuUtilizador() : R.preferencias();
  }, true);

  /* ---------------- 1.9 Assistente movível (cima/baixo, lado direito) ---------------- */
  const CHAVE_Y = 'sgrh-assist-y';
  const limitesY = () => { const barra = document.querySelector('.nav-baixo'); const hb = barra && barra.offsetHeight ? barra.offsetHeight : 0; return [hb + 12, Math.max(hb + 60, innerHeight - 140)]; };
  const porNaPosicao = fab => { let y = NaN; try { y = parseFloat(localStorage.getItem(CHAVE_Y)); } catch (e) { } if (isNaN(y)) return; const [a, b] = limitesY(); fab.style.bottom = Math.min(b, Math.max(a, y)) + 'px'; };
  const ligarAssistente = () => {
    const fab = document.getElementById('assist-fab'); if (!fab || fab.dataset.v2151) return;
    fab.dataset.v2151 = '1'; fab.style.touchAction = 'none'; fab.title = (fab.title ? fab.title + ' · ' : '') + 'arraste para cima ou para baixo';
    porNaPosicao(fab);
    let ini = null, moveu = false;
    fab.addEventListener('pointerdown', e => { ini = { y: e.clientY, b: parseFloat(getComputedStyle(fab).bottom) || 22 }; moveu = false; try { fab.setPointerCapture(e.pointerId); } catch (er) { } });
    fab.addEventListener('pointermove', e => {
      if (!ini) return; const d = ini.y - e.clientY;
      if (!moveu && Math.abs(d) < 6) return;
      if (!moveu) { moveu = true; fab.classList.add('a-mover'); }
      const [a, b] = limitesY(); fab.style.bottom = Math.min(b, Math.max(a, ini.b + d)) + 'px';
    });
    const fim = () => { if (ini && moveu) { try { localStorage.setItem(CHAVE_Y, parseFloat(fab.style.bottom)); } catch (er) { } } fab.classList.remove('a-mover'); ini = null; };
    fab.addEventListener('pointerup', fim); fab.addEventListener('pointercancel', fim);
    // um arrasto não abre o Assistente
    fab.addEventListener('click', e => { if (moveu) { e.stopImmediatePropagation(); e.preventDefault(); moveu = false; } }, true);
    addEventListener('resize', () => porNaPosicao(fab));
  };
  R.reporPosicaoAssistente = () => { try { localStorage.removeItem(CHAVE_Y); } catch (e) { } const f = document.getElementById('assist-fab'); if (f) f.style.bottom = ''; };

  /* ---------------- 4.8 ligações públicas no ecrã de entrada ---------------- */
  const ligarEntrada = () => {
    const ent = document.getElementById('ecra-entrada'); if (!ent || ent.classList.contains('oculto') || ent.querySelector('.ent-politicas')) return;
    const caixa = ent.querySelector('.cartao-entrada, form, .entrada-caixa') || ent;
    const d = document.createElement('p'); d.className = 'ent-politicas mudo';
    d.innerHTML = `${ligacao('privacidade.html', 'Política de Privacidade')} · ${ligacao('termos.html', 'Termos de Serviço')}`;
    caixa.appendChild(d);
  };

  new MutationObserver(() => { ligarTema(); ligarAssistente(); ligarEntrada(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => { ligarTema(); ligarAssistente(); ligarEntrada(); });
})();

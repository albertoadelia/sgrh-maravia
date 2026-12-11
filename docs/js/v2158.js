/* SGRH-Marávia 2.16.0 – acabamentos pedidos a 7/12/2026 (Fases 8 e 11 do plano).
   8.4 Auditoria: «Actividade por Utilizador» a toda a largura (a «Última Actividade» saía da janela).
   8.5 Monitorização de Segurança: cada número abre a lista correspondente.
   8.7 Configuração › Sobre: botão para o «Sobre» completo (o mesmo do menu do utilizador).
   11.1 Ao voltar depois de 30 minutos ausente: resumo das pendências e um som suave (se o som estiver ligado).
   11.4 Preferências: o que segue a conta e o que fica só neste aparelho. */
'use strict';
(function () {
  if (!window.R) return;

  /* 8.4 */
  R.envolverRota && R.envolverRota('/auditoria', el => {
    const tenta = () => el.querySelectorAll('.cartao').forEach(c => { const t = ((c.querySelector('h3') || {}).textContent || ''); if (/Actividade por Utilizador|Actividade por Dia/i.test(t)) { c.style.gridColumn = '1 / -1'; c.style.minWidth = '0'; const tb = c.querySelector('table'); if (tb && !tb.closest('.tabela-env')) { const w = document.createElement('div'); w.className = 'tabela-env'; tb.replaceWith(w); w.appendChild(tb); } } });
    tenta(); setTimeout(tenta, 800); setTimeout(tenta, 2000);
  });

  /* 8.5 */
  R.envolverRota && R.envolverRota('/seguranca', el => {
    const ligar = async () => {
      const ks = el.querySelectorAll('#sg-res .kpi'); if (!ks.length || ks[0].dataset.lig) return;
      let d; try { d = await R.api('/api/seguranca/resumo'); } catch (e) { return; }
      const tab = (l, cols) => l.length ? `<div class="tabela-env" style="max-height:60vh"><table class="simples"><thead><tr>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr>${cols.map(c => `<td>${c[2] ? c[2](r) : R.esc(r[c[0]] == null ? '' : r[c[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="mudo">Nada a mostrar.</p>';
      const contas = (R.dados.utilizadores || []);
      const acoes = [
        ['Entradas Falhadas', () => tab(d.ultimasFalhas, [['data', 'Quando', r => R.fdh(r.data)], ['utilizador', 'Conta'], ['resumo', 'O que foi'], ['ip', 'Rede']]), '#/auditoria'],
        ['Contas Bloqueadas Agora', () => d.bloqueadas.length ? `<ul>${d.bloqueadas.map(u => `<li>${R.esc(u)}</li>`).join('')}</ul><p class="mudo">Desbloqueiam sozinhas 15 minutos depois da última tentativa, ou repondo a palavra-passe em Utilizadores.</p>` : '<p class="mudo">Nenhuma conta bloqueada.</p>', '#/utilizadores'],
        ['Sessões Abertas', () => tab(d.sessoes, [['utilizador', 'Conta'], ['perfil', 'Perfil'], ['ip', 'Rede'], ['criada', 'Entrou', r => R.fdh(r.criada)], ['visto', 'Última actividade', r => R.fdh(r.visto)]]), ''],
        ['Acessos Reservados', () => tab(d.acessos, [['nome', 'Conta', r => R.esc(r.nome || r.utilizador)], ['acesso', 'Acesso'], ['ate', 'Até', r => r.ate ? R.fd(r.ate) : '—'], ['estado', 'Estado']]), '#/utilizadores'],
        ['Contas Activas', () => tab(contas.filter(u => u.activo !== false), [['nome', 'Nome'], ['utilizador', 'Utilizador'], ['perfil', 'Perfil', r => R.esc(r.perfil) + (r.maximo ? ' (máximo)' : '')]]), '#/utilizadores'],
        ['A Mudar a Palavra-passe', () => tab(contas.filter(u => u.mudarSenha), [['nome', 'Nome'], ['utilizador', 'Utilizador']]), '#/utilizadores'],
        ['Última Cópia', () => `<p>${d.ultimaCopia ? 'A última cópia é de ' + R.fdh(d.ultimaCopia) + '.' : 'Não há cópias.'}</p>`, '#/copias'],
        ['Portal e Google', () => `<p>Portal do Funcionário: <b>${d.portal.activo ? 'ligado' : 'desligado'}</b>. Entrada com Google na Web: <b>${d.google ? 'ligada' : 'desligada'}</b>.</p>`, '#/configuracao']
      ];
      ks.forEach((k, i) => {
        const a = acoes[i]; if (!a) return; k.dataset.lig = '1'; k.classList.add('kpi-clicavel'); k.setAttribute('role', 'button'); k.tabIndex = 0; k.title = 'Ver a lista';
        const abrir = () => R.modal({ titulo: a[0], largura: 'largo', corpo: a[1](), botoes: [...(a[2] ? [{ l: 'Abrir a Página', acc: () => { location.hash = a[2]; return true; } }] : []), { l: 'Fechar', v: null, cls: 'prim' }] });
        k.onclick = abrir; k.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } };
      });
    };
    setTimeout(ligar, 600); setTimeout(ligar, 2000);
  });

  /* 8.7 */
  R.envolverRota && R.envolverRota('/configuracao', el => {
    const c = Array.from(el.querySelectorAll('.cartao')).find(x => /Sobre e Contactos/.test((x.querySelector('h3') || {}).textContent || ''));
    if (!c || c.querySelector('#cf-sobre-todo')) return;
    c.querySelector('h3').insertAdjacentHTML('afterend', `<p style="margin:0 0 8px"><button class="btn peq" type="button" id="cf-sobre-todo">${R.ic('info', 'p')} Ver o «Sobre» completo (Visão, Missão, Valores…)</button></p>`);
    c.querySelector('#cf-sobre-todo').onclick = () => R.sobreMaravia();
    R.iconizar && R.iconizar(c);
  });

  /* 7.3 Reparar a Nuvem (Sincronização › Estado, só no programa, Administradores) */
  R.envolverRota && R.envolverRota('/sincronizacao', el => {
    if (window.SGRH_WEB || !R.pode('admin') || el.querySelector('#sy-reparar')) return;
    const alvo = el.querySelector('#sy-tab-estado') || el;
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'sy-reparar';
    c.innerHTML = `<h3>${R.ic('wrench', 'p')} Reparar a Nuvem</h3><p class="mudo" style="margin-top:0">Use quando aparecer «cipher: message authentication failed», «ficheiro incompleto ou danificado na nuvem» ou quando um computador novo não consegue receber os dados. O programa confere cada parte dos dados na nuvem e volta a enviar, a partir deste computador, as que estiverem danificadas.</p><label style="display:block;margin:0 0 8px"><input type="checkbox" id="sy-rep-f"> Conferir também os ficheiros (anexos, fotografias, Biblioteca) – mais demorado; os que não abrirem são reenviados por quem os tiver (2.21.0)</label><button class="btn" id="sy-rep-b">${R.ic('wrench', 'p')} Conferir e Reparar Agora</button> <span class="mudo" id="sy-rep-r" aria-live="polite"></span>`;
    alvo.appendChild(c); R.iconizar && R.iconizar(c);
    c.querySelector('#sy-rep-b').onclick = async () => {
      const b = c.querySelector('#sy-rep-b'), r = c.querySelector('#sy-rep-r'); b.disabled = true; r.textContent = 'A conferir a nuvem…';
      try {
        const fich = !!(c.querySelector('#sy-rep-f') || {}).checked;
        const o = await R.api('/api/sync/reparar', { method: 'POST', corpo: { ficheiros: fich } });
        const p = [];
        if ((o.danificadas || []).length) p.push('Dados reparados: ' + o.danificadas.join(', ') + '.');
        if ((o.ficheiros || []).length) p.push('Ficheiros danificados na nuvem: ' + o.ficheiros.length + ' (reenviados por quem os tiver).');
        if ((o.porReceber || []).length) p.push('Ainda por receber neste computador: ' + o.porReceber.join(', ') + '.');
        r.textContent = p.length ? p.join(' ') : 'Tudo em ordem: nenhuma parte danificada.'; R.aviso(r.textContent, 'ok');
      }
      catch (e) { r.textContent = e.message; R.aviso(e.message, 'erro'); }
      finally { b.disabled = false; }
    };
  });

  /* 2.16.1: cartões acrescentados por outros módulos à Sincronização apareciam em TODOS os separadores
     (Mudar para Outra Conta, Documentos, Versão Web, Utilização do Serviço, Trocar o Segredo…).
     Cada um passa para o separador certo; o que não se reconhece vai para «Ligação». */
  const SEP_DE = [
    [/^(Estado|Coerência|Aparelhos|Conflitos|Utilização do Serviço|Reparar a Nuvem|Diagnóstico|Documentos \(Fotos)/i, 'estado'],
    [/^(Ligação|Funcionamento|Chave|Mudar para Outra Conta|Trocar o Segredo|Usar o SGRH|Código do Script|Acesso pela Rede)/i, 'ligacao'],
    [/^(Actualizações|Pacote|Publicar|Versão Web|Pasta do Site)/i, 'actualizacoes'],
    [/^(Ajuda|Guia|Como Funciona|O Que Está|Perguntas)/i, 'ajuda'],
    [/^(Entrada com Google|Portal do Funcionário|Acesso e Portal)/i, 'acesso'] // 2.17.0
  ];
  const arrumarSync = el => {
    if (!el.querySelector('#sy-tab-estado')) return;
    Array.from(el.children).concat(Array.from((el.querySelector('.grelha') || { children: [] }).children)).forEach(c => {
      if (!c.classList || !c.classList.contains('cartao') || c.closest('[id^="sy-tab-"]')) return;
      const t = ((c.querySelector('h3') || {}).textContent || '').replace(/^[^A-Za-zÀ-ú]+/, '').trim();
      const g = (SEP_DE.find(x => x[0].test(t)) || [null, 'ligacao'])[1];
      const alvo = el.querySelector('#sy-tab-' + g); if (alvo) alvo.appendChild(c);
    });
  };
  R.envolverRota && R.envolverRota('/sincronizacao', el => {
    arrumarSync(el); setTimeout(() => arrumarSync(el), 600); setTimeout(() => arrumarSync(el), 2000);
    if (!el.dataset.v2161) { el.dataset.v2161 = '1'; const ob = new MutationObserver(() => arrumarSync(el)); ob.observe(el, { childList: true }); window.addEventListener('hashchange', () => ob.disconnect(), { once: true }); }
  });

  /* 11.1 regresso depois de uma ausência */
  let saiu = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saiu = Date.now(); return; }
    if (!saiu || !R.eu || Date.now() - saiu < 30 * 60000) return;
    saiu = 0;
    try { R.actualizarAlertas && R.actualizarAlertas(); } catch (e) { }
    const n = (R.alertas || []).length, msg = (R.naoLidas || 0);
    const p = (R.eu && R.eu.prefs) || {};
    if ((n || msg) && p.som !== false && p.somTipo !== 'silencio' && R.tocarSom) R.tocarSom('suave', p.somVolume);
    R.aviso(`Bem-vindo de volta, ${(R.eu.nome || R.eu.utilizador || '').split(' ')[0]}. ${n ? n + ' alerta(s) na Agenda' : 'Sem alertas novos'}${msg ? ' · ' + msg + ' mensagem(ns) por ler' : ''}.`, 'info');
  });

  /* 11.4 */
  const prefsAnt = R.preferencias;
  if (prefsAnt) R.preferencias = function () {
    const r = prefsAnt.apply(this, arguments);
    setTimeout(() => { const m = document.querySelector('#modais .fundo-modal:last-child .modal'); if (!m || m.querySelector('#pref-onde')) return; const b = m.querySelector('.m-corpo') || m; b.insertAdjacentHTML('afterbegin', '<div class="caixa-info" id="pref-onde" style="margin-bottom:10px"><b>Onde ficam as preferências.</b> O tema, a leitura, o som e a página inicial ficam <b>na sua conta</b>: aparecem iguais em qualquer computador ou telemóvel onde entrar. O PIN de desbloqueio e a entrada com Google ficam <b>só neste aparelho</b>.</div>'); }, 120);
    return r;
  };
})();

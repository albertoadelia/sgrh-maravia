/* SGRH-Marávia 2.7 – Preferências do utilizador, temas ao estilo do Windows (Claro, Escuro, Automático) com cor de
   destaque, Centro de Notificações, visita guiada que aponta para o ecrã, Guião do Utilizador, Formação com
   auto-avaliação, Sucessão nos cargos de chefia, Análise de Pessoas e Necessidades de Professores.
   Autor: Alberto Adélia Manhice. */
'use strict';

/* ======================= Temas e preferências ======================= */
R.TEMAS.unshift(
  ['auto', 'Automático (segue o Windows)', ['#ffffff', '#0f6cbd', '#202020', '#f3f3f3']],
  ['fluent-claro', 'Claro (estilo Windows)', ['#ffffff', '#0f6cbd', '#f3f3f3', '#e5e5e5']],
  ['fluent-escuro', 'Escuro (estilo Windows)', ['#202020', '#4cc2ff', '#2b2b2b', '#3a3a3a']]);
R.DESTAQUES = [['#0f6cbd', 'Azul'], ['#13684b', 'Verde'], ['#6b4fbb', 'Violeta'], ['#c2410c', 'Laranja'], ['#b4235a', 'Framboesa'], ['#4b5563', 'Grafite'], ['#007a48', 'Moçambique']];
R.prefs = function () { let l = {}; try { l = JSON.parse(localStorage.getItem('sgrh-prefs') || '{}'); } catch (e) { } return Object.assign({}, l, (R.eu && R.eu.prefs) || {}); };
(function () {
  const orig = R.aplicarTema;
  const mm = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  R.aplicarTema = function (t) {
    if (t === 'auto') { orig(mm && mm.matches ? 'fluent-escuro' : 'fluent-claro'); R.temaActual = 'auto'; try { localStorage.setItem('sgrh-tema', 'auto'); } catch (e) { } }
    else orig(t);
    R.aplicarDestaque && R.aplicarDestaque();
  };
  if (mm && mm.addEventListener) mm.addEventListener('change', () => { if (R.temaActual === 'auto') R.trocarTema ? R.trocarTema('auto') : R.aplicarTema('auto'); }); // 2.14.2 (98): a troca automática do modo Sistema também é animada
  let t0 = null; try { t0 = localStorage.getItem('sgrh-tema'); } catch (e) { }
  R.aplicarTema(t0 || 'auto');
})();
const misturar = (hex, com, p) => { const a = hex.replace('#', ''), b = com.replace('#', ''); const c = i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - p) + parseInt(b.slice(i, i + 2), 16) * p).toString(16).padStart(2, '0'); return '#' + c(0) + c(2) + c(4); };
R.aplicarDestaque = function () {
  const h = document.documentElement; const tema = h.dataset.tema || '';
  ['--p1', '--p2', '--p3', '--pc', '--lat-act', '--hero1', '--hero2'].forEach(v => h.style.removeProperty(v));
  if (!/^fluent/.test(tema)) return;
  const d = R.prefs().destaque || '#0f6cbd'; const esc = tema === 'fluent-escuro';
  const claro = misturar(d, '#ffffff', 0.35);
  h.style.setProperty('--p1', esc ? claro : misturar(d, '#000000', 0.2)); h.style.setProperty('--p2', esc ? claro : d); h.style.setProperty('--p3', esc ? misturar(d, '#ffffff', 0.5) : misturar(d, '#ffffff', 0.15));
  h.style.setProperty('--pc', esc ? misturar(d, '#202020', 0.78) : misturar(d, '#ffffff', 0.9)); h.style.setProperty('--lat-act', esc ? misturar(d, '#202020', 0.8) : misturar(d, '#ffffff', 0.88));
  h.style.setProperty('--hero1', d); h.style.setProperty('--hero2', misturar(d, '#ffffff', 0.25));
  if (window.Chart && R.configurarGraficos) R.configurarGraficos();
};
R.aplicarDestaque();
R.aplicarPrefs = function () {
  const p = R.prefs(); const h = document.documentElement;
  if (p.letra) h.style.fontSize = p.letra + '%';
  h.classList.toggle('compacta', p.densidade === 'compacta');
  // 2.11 – a preferência do utilizador manda (acompanha-o em todos os aparelhos); por omissão, com animações
  h.classList.toggle('menos-animacoes', !!p.animacoes);
  try { const a = JSON.parse(localStorage.getItem('sgrh-acess') || '{}'); if (!!a.animacoes !== !!p.animacoes) { a.animacoes = !!p.animacoes; localStorage.setItem('sgrh-acess', JSON.stringify(a)); } } catch (e) { }
  R.aplicarDestaque();
};
R.preferencias = async function () {
  const p = R.prefs(); const temaAct = R.temaActual || 'auto';
  const pags = R.MENU.flatMap(([g, l]) => l.filter(i => !i[3] || R.pode(i[3])).map(i => [i[0], g + ' › ' + i[2]]));
  const r = await R.modal({
    titulo: 'Preferências', largura: 'largo prefs-modal', fecharFora: true,
    corpo: `<div class="prefs-sec"><h4>${R.ic('palette', 'p')} Aspecto</h4>
      <div class="prefs-temas">${[['fluent-claro', 'Claro', 'sun'], ['fluent-escuro', 'Escuro', 'moon'], ['auto', 'Automático', 'monitor']].map(([k, l, ic]) => `<button type="button" class="prefs-tema ${temaAct === k ? 'activo' : ''}" data-tema="${k}"><span class="pt-am pt-${k}"></span>${R.ic(ic, 'p')} ${l}</button>`).join('')}<button type="button" class="prefs-tema ${/^(auto|fluent)/.test(temaAct) ? '' : 'activo'}" data-tema="outros"><span class="pt-am pt-outros"></span>${R.ic('palette', 'p')} Outros temas…</button></div>
      <label class="prefs-l">Cor de destaque</label><div class="prefs-cores">${R.DESTAQUES.map(([c, n]) => `<button type="button" class="prefs-cor ${(p.destaque || '#0f6cbd') === c ? 'activo' : ''}" data-cor="${c}" title="${n}" style="background:${c}"></button>`).join('')}</div>
      <p class="mudo" style="margin:4px 0 0">A cor de destaque aplica-se aos temas Claro, Escuro e Automático.</p></div>
      <div class="prefs-sec"><h4>${R.ic('type', 'p')} Leitura</h4>${R.form([{ k: 'letra', l: 'Tamanho da letra', t: 'select', op: [['', 'Normal (100%)'], ['90', 'Pequena (90%)'], ['110', 'Grande (110%)'], ['125', 'Muito grande (125%)']], w: 2 }, { k: 'densidade', l: 'Densidade das listas', t: 'select', op: [['', 'Normal'], ['compacta', 'Compacta (mais linhas no ecrã)']], w: 2 }, { k: 'animacoes', l: 'Reduzir animações', t: 'check', w: 2 }], p)}</div>
      <div class="prefs-sec"><h4>${R.ic('settings', 'p')} Funcionamento</h4>${R.form([{ k: 'inicio', l: 'Página ao entrar', t: 'select', op: pags, w: 3 }, { k: 'som', l: 'Som quando chega uma mensagem', t: 'check', w: 3 }], Object.assign({ inicio: '#/painel', som: p.som !== false }, p))}
      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-a="sons">${R.ic('bell-ring', 'p')} Sons dos Avisos (escolher e experimentar)</button><button type="button" class="btn" data-a="visita">${R.ic('sparkles', 'p')} Rever a Visita Guiada</button><button type="button" class="btn" data-a="guia">${R.ic('book-open', 'p')} Guião do Utilizador</button><button type="button" class="btn" data-a="senha">${R.ic('key-round', 'p')} Alterar a Palavra-passe</button>${window.SGRH_WEB && !((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone) ? `<button type="button" class="btn prim" data-a="instalar">${R.ic('smartphone', 'p')} Instalar no Telemóvel ou Computador</button>` : ''}</div></div>
      <p class="mudo">As preferências ficam guardadas na sua conta e seguem-no para qualquer computador.</p>`,
    aoAbrir: (m, fechar) => {
      m.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { if (b.dataset.tema === 'outros') { fechar(null); setTimeout(() => R.escolherTema(), 30); return; } m.querySelectorAll('[data-tema]').forEach(x => x.classList.remove('activo')); b.classList.add('activo'); R.aplicarTema(b.dataset.tema); m._tema = b.dataset.tema; });
      m.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { m.querySelectorAll('[data-cor]').forEach(x => x.classList.remove('activo')); b.classList.add('activo'); m._cor = b.dataset.cor; R.eu && (R.eu.prefs = Object.assign({}, R.eu.prefs, { destaque: b.dataset.cor })); try { localStorage.setItem('sgrh-prefs', JSON.stringify(Object.assign(R.prefs(), { destaque: b.dataset.cor }))); } catch (e) { } R.aplicarDestaque(); });
      m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; fechar(null); setTimeout(() => a === 'visita' ? R.visitaGuiada() : a === 'guia' ? R.irPara('#/guia') : a === 'sons' ? R.escolherSom() : a === 'instalar' ? R.instalarAplicacao() : R.mudarSenha(), 30); });
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Guardar', cls: 'prim', acc: m => Object.assign(R.lerForm(m), { tema: m._tema, destaque: m._cor }) }]
  });
  if (!r) { R.aplicarTema(R.temaActual); return; }
  const novo = Object.assign({}, p, r); if (!r.tema) delete novo.tema; if (!r.destaque) novo.destaque = p.destaque;
  try { localStorage.setItem('sgrh-prefs', JSON.stringify(novo)); } catch (e) { }
  if (r.tema && R.eu) { R.eu.tema = r.tema; R.api('/api/eu', { method: 'POST', corpo: { tema: r.tema } }).catch(() => { }); }
  document.documentElement.style.fontSize = novo.letra ? novo.letra + '%' : '';
  await R.guardarPrefs(novo); R.aplicarPrefs(); R.aviso('Preferências guardadas.', 'ok'); R.encaminhar();
};

/* ======================= Centro de Notificações ======================= */
R._chaveNotif = () => 'sgrh-notif-' + ((R.eu && R.eu.utilizador) || '');
R.notificacoes = () => { try { return JSON.parse(localStorage.getItem(R._chaveNotif()) || '[]'); } catch (e) { return []; } };
R.notificar = function (tipo, titulo, texto, link) {
  if (!R.eu) return;
  const l = R.notificacoes();
  if (l.length && l[0].titulo === titulo && l[0].texto === texto && Date.now() - new Date(l[0].quando).getTime() < 60000) return;
  l.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), tipo, titulo, texto, link: link || '', quando: R.agoraISO(), lida: false });
  try { localStorage.setItem(R._chaveNotif(), JSON.stringify(l.slice(0, 120))); } catch (e) { }
  R.pintarSinoNotif();
};
R.pintarSinoNotif = function () {
  const b = R.$('#btn-alertas'); if (!b) return;
  const n = R.notificacoes().filter(x => !x.lida).length;
  b.classList.toggle('com-notif', n > 0); b.title = 'Centro de Notificações' + (n ? ` (${n} por ler)` : '');
};
R.IC_NOTIF = { mensagem: 'message-circle', sync: 'refresh-ccw-dot', pedido: 'user-plus', versao: 'sparkles', alerta: 'bell', info: 'info' };
R.janelaAlertasAntiga = R.janelaAlertas;
R.janelaAlertas = function () {
  let sep = R.notificacoes().some(x => !x.lida) ? 'notif' : 'alertas';
  return R.modal({ titulo: 'Centro de Notificações', largura: 'largo centro-notif', fecharFora: true, corpo: '<div class="separadores" id="cn-sep"></div><div id="cn-corpo"></div>',
    aoAbrir: (m, fechar) => {
      const pintar = () => {
        const l = R.notificacoes(); const nl = l.filter(x => !x.lida).length; const a = R.alertas || [];
        m.querySelector('#cn-sep').innerHTML = `<a data-s="notif" class="${sep === 'notif' ? 'activo' : ''}">Notificações${nl ? ` <i class="contador-l">${nl}</i>` : ''}</a><a data-s="alertas" class="${sep === 'alertas' ? 'activo' : ''}">Alertas e Prazos <span class="mudo">(${a.filter(x => x.n >= 2).length})</span></a>`;
        m.querySelectorAll('#cn-sep [data-s]').forEach(x => x.onclick = () => { sep = x.dataset.s; pintar(); });
        const c = m.querySelector('#cn-corpo');
        if (sep === 'notif') {
          c.innerHTML = (l.length ? `<div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:8px"><button type="button" class="btn peq" id="cn-lidas">${R.ic('check-check', 'p')} Marcar Tudo como Lido</button><button type="button" class="btn peq" id="cn-limpar">${R.ic('trash-2', 'p')} Limpar</button></div>` : '') +
            (l.length ? `<div class="lista-notif">${l.map(x => `<a class="notif-item ${x.lida ? '' : 'nova'}" data-id="${x.id}" href="${R.esc(x.link || '#')}"><span class="ic">${R.ic(R.IC_NOTIF[x.tipo] || 'info')}</span><span class="nt"><b>${R.esc(x.titulo)}</b><small>${R.esc(x.texto || '')}</small></span><small class="mudo">${R.haQuanto ? R.esc(R.haQuanto(x.quando.slice(0, 19))) : ''}</small></a>`).join('')}</div>` : '<div class="vazio">Sem notificações. Aqui aparecem as mensagens novas, os pedidos de acesso, as alterações recebidas de outros computadores e as versões novas.</div>');
          const gl = (f) => { const x = R.notificacoes().map(f); try { localStorage.setItem(R._chaveNotif(), JSON.stringify(x.filter(Boolean))); } catch (e) { } R.pintarSinoNotif(); pintar(); };
          const bl = c.querySelector('#cn-lidas'); if (bl) bl.onclick = () => gl(x => Object.assign(x, { lida: true }));
          const bc = c.querySelector('#cn-limpar'); if (bc) bc.onclick = () => gl(() => null);
          c.querySelectorAll('.notif-item').forEach(x => x.onclick = () => { const id = x.dataset.id; const nl2 = R.notificacoes().map(y => y.id === id ? Object.assign(y, { lida: true }) : y); try { localStorage.setItem(R._chaveNotif(), JSON.stringify(nl2)); } catch (e) { } R.pintarSinoNotif(); if (x.getAttribute('href') !== '#') fechar(null); });
        } else {
          const niveis = [[3, 'Urgente', 'perigo'], [2, 'A Acompanhar', 'aviso'], [1, 'Informação', 'info']];
          c.innerHTML = a.length ? `<div class="resumo-alertas">${niveis.map(([n, t, cl]) => `<span class="pilula ${cl}">${a.filter(x => (x.n >= 3 ? 3 : x.n) === n).length} ${t.toLowerCase()}</span>`).join('')}</div>` + niveis.map(([n, t, cl]) => {
            const xs = a.filter(x => (x.n >= 3 ? 3 : x.n) === n); if (!xs.length) return '';
            const cats = {}; xs.forEach(x => (cats[x.cat] = cats[x.cat] || []).push(x));
            return `<h4 class="grupo-alertas ${cl}">${t} <span class="mudo">(${xs.length})</span></h4><div class="grelha-cats">` + Object.keys(cats).map(k => `<details class="cat-alertas" ${n >= 2 ? 'open' : ''}><summary>${R.esc(k)} <span class="mudo">(${cats[k].length})</span></summary>${R.htmlAlertas(cats[k], 60)}</details>`).join('') + '</div>';
          }).join('') : R.htmlAlertas([]);
          c.querySelectorAll('a').forEach(x => x.addEventListener('click', () => fechar(null)));
        }
      };
      pintar();
    } });
};
/* pedidos de acesso por decidir (Administradores) – de 3 em 3 minutos */
R._pedidosVistos = null;
setInterval(async () => {
  if (!R.eu || !R.pode || !R.pode('admin') || R._bloqueado) return;
  let l; try { l = await R.api('/api/acesso/pedidos'); } catch (e) { return; }
  const pend = (Array.isArray(l) ? l : (l && l.pedidos) || []).filter(p => !p.estado || p.estado === 'pendente');
  const ids = pend.map(p => p.id).join(',');
  if (R._pedidosVistos !== null && pend.length && ids !== R._pedidosVistos) R.notificar('pedido', 'Pedido de acesso por decidir', pend.length + ' pedido(s) à espera de decisão.', '#/pedidos-acesso');
  R._pedidosVistos = ids;
}, 600000);

/* ======================= Visita guiada que aponta ======================= */
R.PASSOS_VISITA = [
  [null, 'sparkles', 'Bem-vindo ao SGRH-Marávia', 'O sistema de gestão de recursos humanos do SDEJT de Marávia: fichas do pessoal, escolas, documentos, avaliação, relatórios e muito mais, num só programa que funciona mesmo sem Internet. Vamos ver onde está cada coisa.'],
  ['#menu', 'layout-dashboard', 'O menu', 'Organizado por assuntos: Geral, Gestão de Pessoal, Carreira e Desempenho, Planificação e Relatórios, Conhecimento e Administração. Clique no título de um grupo para o abrir ou fechar.'],
  ['.pesquisa-global', 'search', 'Pesquisa', 'Escreva o nome, o crachá ou o NUIT para encontrar um funcionário. Ctrl+K abre a lista de todas as páginas.'],
  ['#btn-mensagens', 'message-circle', 'Mensagens', 'Mensagens privadas entre colegas, cifradas. Chegam em poucos segundos e tocam um aviso curto.'],
  ['#btn-alertas', 'bell', 'Centro de Notificações', 'Alertas e prazos de RH (o vermelho é urgente), mensagens novas, pedidos de acesso e versões novas, num só lugar.'],
  ['#sync-ind', 'refresh-ccw-dot', 'Sincronização', 'Com Internet o programa envia e recebe sozinho. Clique aqui para ver o que falta enviar.'],
  ['#utilizador', 'user', 'A sua conta e preferências', 'Clique no seu nome para mudar o tema (Claro, Escuro ou Automático), a cor de destaque, o tamanho da letra e a palavra-passe.'],
  ['#assist-fab', 'bot', 'O assistente', 'Pergunte como fazer algo no programa ou sobre as regras de RH; também ajuda a redigir documentos. Não escreva dados pessoais.'],
  [null, 'circle-check', 'Pronto!', 'Carregue em F1 em qualquer página para ver a ajuda dessa página. O Guião do Utilizador e a Formação estão em Conhecimento. Bom trabalho!']
];
R.visitaGuiada = function () {
  return new Promise(resolve => {
    let i = 0;
    const camada = document.createElement('div'); camada.className = 'vg-camada';
    camada.innerHTML = '<div class="vg-foco"></div><div class="vg-balao" role="dialog" aria-live="polite"></div>';
    document.body.appendChild(camada);
    const foco = camada.querySelector('.vg-foco'), bal = camada.querySelector('.vg-balao');
    const fim = v => { camada.remove(); window.removeEventListener('resize', pintar); document.removeEventListener('keydown', tecla); resolve(v); };
    const tecla = e => { if (e.key === 'Escape') fim(false); if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); };
    const mover = d => { i = Math.max(0, Math.min(R.PASSOS_VISITA.length - 1, i + d)); pintar(); };
    function pintar() {
      const [sel, ic, t, x] = R.PASSOS_VISITA[i];
      const alvo = sel ? Array.from(document.querySelectorAll(sel)).find(e => e.offsetParent || e.getClientRects().length) : null;
      bal.innerHTML = `<span class="vg-ic">${R.ic(ic)}</span><h3>${R.esc(t)}</h3><p>${R.esc(x)}</p><div class="vg-pontos">${R.PASSOS_VISITA.map((_, k) => `<i class="${k === i ? 'activo' : ''}"></i>`).join('')}</div>
        <div class="vg-botoes">${i < R.PASSOS_VISITA.length - 1 ? '<button type="button" class="btn" data-a="saltar">Saltar</button>' : ''}<span style="flex:1"></span>${i ? '<button type="button" class="btn" data-a="ant">Anterior</button>' : ''}<button type="button" class="btn prim" data-a="seg">${i === R.PASSOS_VISITA.length - 1 ? 'Começar a Usar' : 'Seguinte'}</button></div>`;
      bal.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'saltar') return fim(false); if (a === 'ant') return mover(-1); if (i === R.PASSOS_VISITA.length - 1) return fim(true); mover(1); });
      if (alvo) {
        alvo.scrollIntoView({ block: 'nearest' });
        const r = alvo.getBoundingClientRect(), m = 6;
        Object.assign(foco.style, { display: 'block', left: (r.left - m) + 'px', top: (r.top - m) + 'px', width: (r.width + 2 * m) + 'px', height: Math.min(r.height + 2 * m, innerHeight - 20) + 'px' });
        camada.classList.remove('centro');
        const bw = Math.min(360, innerWidth - 24); bal.style.width = bw + 'px';
        let left = r.right + 18, top = r.top;
        if (left + bw > innerWidth - 12) { left = Math.max(12, Math.min(r.left, innerWidth - bw - 12)); top = r.bottom + 16; }
        const bh = bal.offsetHeight || 240; if (top + bh > innerHeight - 12) top = Math.max(12, r.top - bh - 16);
        Object.assign(bal.style, { left: left + 'px', top: top + 'px' });
      } else { foco.style.display = 'none'; camada.classList.add('centro'); Object.assign(bal.style, { left: '', top: '', width: '' }); }
      setTimeout(() => { const b = bal.querySelector('.btn.prim'); b && b.focus(); }, 30);
    }
    window.addEventListener('resize', pintar); document.addEventListener('keydown', tecla);
    pintar();
  });
};

/* ======================= Guião do Utilizador ======================= */
R.GUIAO = [
  ['Primeiros passos', 'log-in', `<p>O SGRH-Marávia abre numa janela própria. Entre com o seu <b>utilizador</b> e a sua <b>palavra-passe</b>. No primeiro acesso, ou quando o Administrador repõe a palavra-passe, o programa pede uma palavra-passe pessoal (pelo menos 8 caracteres).</p><p>Num computador novo, basta entrar com a sua conta: o programa transfere os dados (precisa de Internet só nessa vez). Se ainda não tem conta, use <b>Pedir acesso</b> no ecrã de entrada – o Administrador recebe o pedido e decide.</p><p>No fim do trabalho num computador emprestado, clique no seu nome › <b>Desligar este computador</b>.</p>`],
  ['O ecrã principal', 'layout-dashboard', `<p>À esquerda está o <b>menu</b>, por assuntos; o botão no canto superior esquerdo (ou <b>Ctrl+B</b>) esconde-o ou mostra-o, e no telemóvel abre-o como gaveta. Em cima, numa só barra de ponta a ponta, com o emblema: a <b>pesquisa</b> (nome, crachá, NUIT), o atalho <b>Ctrl+K</b> para ir a qualquer página, o estado da <b>sincronização</b>, as <b>Mensagens</b>, os aniversariantes, a prova de vida e o <b>Centro de Notificações</b> (sino).</p><p>Em cada página aparece o caminho (Grupo › Página › Ficha) e o botão <b>Voltar</b> (também Alt+←). <b>F1</b> mostra a ajuda da página aberta.</p>`],
  ['Funcionários e fichas', 'users', `<p>Em <b>Funcionários</b> procure, filtre e abra a ficha de cada pessoa. A ficha tem separadores: Dados da Ficha, Percurso, Carreira e TSU, Movimentos, Assiduidade, Avaliações, Formação, Processo e Anexos.</p><p><b>Ficha Individual</b> gera o documento com o Emblema e a fotografia; escolha a finalidade (Uso Interno, Prova de Vida, Instrução de Processo Administrativo…). Em <b>Anexos</b> pode arrastar os documentos digitalizados para o cartão; clique no nome para os ver sem transferir.</p>`],
  ['Movimentos, documentos e despachos', 'repeat', `<p>Cada acto (nomeação, transferência, promoção, aposentação…) regista-se em <b>Movimentos e Actos</b>. Marque «Actualizar a ficha» para o programa mudar a ficha e guardar o histórico.</p><p>Em <b>Documentos e Modelos</b> escolha o modelo (Declaração, Despacho, Guia de Marcha, Auto de Entrega de Pastas…) e o funcionário. O texto abre no editor (régua, letra, margens, tabelas) e vê a folha antes de guardar em Word ou PDF. O assistente pode ajudar a melhorar a redacção.</p>`],
  ['Assiduidade, avaliação e carreira', 'star', `<p><b>Férias, Faltas e Licenças</b> regista as ausências e o plano de férias. <b>Avaliação do Desempenho</b> segue o SAD (Decreto n.º 69/2026) e os modelos antigos por ano. O perfil de competências (radar) aparece na ficha e na Ficha Individual.</p><p><b>Progressão e Promoção</b> mostra quem cumpre o tempo e os requisitos (Decreto n.º 36/2025); <b>Aposentações</b> lista quem atinge o limite de idade.</p>`],
  ['Relatórios e estatísticas', 'chart-column', `<p><b>Relatórios e Estatísticas</b> tem quadros prontos, com gráficos e exportação para Excel (com gráficos verdadeiros do Excel) e Word. O <b>Relatório Periódico</b> prepara o texto mensal a anual. <b>Evolução</b> mostra os números de anos anteriores – pode lançar os números oficiais de cada ano. <b>Análise de Pessoas</b> mostra pirâmide etária, rotatividade, absentismo e equilíbrio de género nas chefias.</p>`],
  ['Mensagens e assistente', 'message-circle', `<p>As <b>Mensagens</b> são privadas e cifradas: só quem envia e quem recebe as lêem. Pode juntar emojis e anexos (até 25 MB cada, qualquer formato, incluindo .zip), guardados durante o prazo definido pelo Administrador. Pode editar uma mensagem nos primeiros 15 minutos e apagar as suas mensagens.</p><p>O <b>assistente</b> (canto inferior direito) responde a perguntas sobre o programa e as regras de RH, lê capturas de ecrã e documentos anexados, e pode inserir texto no documento aberto no editor.</p>`],
  ['Sincronização e cópias', 'refresh-ccw-dot', `<p>Com Internet, o programa sincroniza sozinho (pouco depois de cada alteração e de 15 em 15 minutos). Clique no indicador do topo para ver o que está por enviar e «Enviar Agora». As <b>Cópias de Segurança</b> são diárias; use «Validar Cópia» para confirmar que uma cópia abre bem, sem mexer nos dados.</p>`],
  ['Segurança e privacidade', 'shield-check', `<p>Não partilhe a sua palavra-passe. O ecrã bloqueia sozinho depois de algum tempo sem uso (Ctrl+L bloqueia logo). A Previdência Social e os casos de saúde são reservados. Toda a actividade fica na <b>Auditoria</b>.</p>`],
];
R.rota('/guia', function (el) {
  el.innerHTML = R.cabPagina('Guião do Utilizador', 'Como usar o SGRH-Marávia, passo a passo. Pode guardá-lo em Word ou PDF para imprimir.', `<button class="btn" id="gu-word">${R.ic('file-text', 'p')} Word</button><button class="btn" id="gu-pdf">${R.ic('printer', 'p')} PDF</button><a class="btn prim" href="#/aprender">${R.ic('graduation-cap', 'p')} Formação e Auto-avaliação</a>`) +
    `<div class="guia-grelha"><nav class="cartao guia-indice">${R.GUIAO.map(([t, ic], i) => `<a href="#gu-${i}">${R.ic(ic, 'p')} ${i + 1}. ${R.esc(t)}</a>`).join('')}</nav><div>${R.GUIAO.map(([t, ic, h], i) => `<section class="cartao guia-cap" id="gu-${i}"><h3>${R.ic(ic, 'p')} ${i + 1}. ${R.esc(t)}</h3>${h}</section>`).join('')}</div></div>`;
  el.querySelectorAll('.guia-indice a').forEach(a => a.onclick = e => { e.preventDefault(); const s = el.querySelector(a.getAttribute('href')); s && s.scrollIntoView({ behavior: 'smooth' }); });
  const doc = () => R.cabecalhoDoc('GUIÃO DO UTILIZADOR DO SGRH-MARÁVIA') + `<div class="doc">${R.GUIAO.map(([t, , h], i) => `<h2>${i + 1}. ${R.esc(t)}</h2>${h}`).join('')}<p class="peq">Versão ${R.versao} · ${R.extenso(R.hoje())}</p></div>`;
  R.$('#gu-word').onclick = () => R.baixarWord('Guião do Utilizador do SGRH-Marávia', doc(), 'Guião do Utilizador do SGRH-Marávia', { assunto: 'Guião do Utilizador', palavras: 'SGRH-Marávia, Guião, Formação, Utilizador', categoria: 'Manual' });
  R.$('#gu-pdf').onclick = () => R.imprimir(doc(), 'Guião do Utilizador do SGRH-Marávia');
});

/* ======================= Formação com auto-avaliação ======================= */
R.LICOES = [
  { id: 'base', t: 'Navegar no programa', ic: 'layout-dashboard', texto: 'O menu à esquerda organiza as páginas por assunto. A pesquisa no topo encontra funcionários pelo nome, crachá ou NUIT. Ctrl+K leva a qualquer página e F1 mostra a ajuda da página aberta. O botão Voltar (Alt+←) regressa à página anterior.',
    p: [['Que tecla mostra a ajuda da página aberta?', ['F1', 'F5', 'Ctrl+S'], 0], ['Como se chega depressa a qualquer página?', ['Ctrl+K', 'Ctrl+P', 'Alt+F4'], 0], ['Por que dados pesquisa a barra do topo?', ['Nome, crachá ou NUIT', 'Só pelo número do BI', 'Só pela escola'], 0]] },
  { id: 'fichas', t: 'Fichas e processo individual', ic: 'users', texto: 'A ficha de cada funcionário reúne identificação, carreira, colocação, movimentos, assiduidade, avaliações e formação. A Ficha Individual é gerada com o Emblema e a fotografia e pede a finalidade. Os documentos digitalizados ficam nos Anexos; podem ser arrastados para o cartão e vistos sem transferir.',
    p: [['O que é obrigatório escolher antes de gerar a Ficha Individual?', ['A finalidade', 'A cor da letra', 'A impressora'], 0], ['Onde se guardam os documentos digitalizados do funcionário?', ['No separador Anexos da ficha', 'Na Biblioteca', 'No Painel'], 0], ['Como se vê um anexo sem o transferir?', ['Clicando no nome do documento', 'Só abrindo a pasta de dados', 'Não é possível'], 0]] },
  { id: 'actos', t: 'Movimentos e documentos', ic: 'repeat', texto: 'Cada acto administrativo regista-se em Movimentos e Actos, com o despacho, a entidade, o visto do Tribunal Administrativo e a data de efeitos. Marcando «Actualizar a ficha», o programa muda a ficha e guarda o histórico. Os documentos saem dos modelos, abrem no editor e podem ser guardados em Word ou PDF.',
    p: [['Para a ficha mudar sozinha com o acto, o que se marca?', ['«Actualizar a ficha»', '«Imprimir»', '«Exportar»'], 0], ['Que informação do acto aparece na Ficha Individual?', ['Despacho, entidade, visto e estado', 'Só a data', 'Nada'], 0], ['Em que formatos se guardam os documentos?', ['Word e PDF', 'Só em imagem', 'Só em texto'], 0]] },
  { id: 'seg', t: 'Segurança, mensagens e sincronização', ic: 'shield-check', texto: 'A palavra-passe é pessoal. As mensagens são cifradas e só quem envia e quem recebe as lêem; podem levar anexos durante um prazo. A sincronização é automática com Internet e o indicador do topo mostra o que falta enviar. Num computador emprestado, termine com «Desligar este computador».',
    p: [['Quem pode ler uma mensagem privada?', ['Só quem envia e quem recebe', 'Todos os utilizadores', 'Só o Administrador'], 0], ['Durante quanto tempo se pode editar uma mensagem enviada?', ['15 minutos', '1 dia', 'Sempre'], 0], ['O que fazer no fim do trabalho num computador emprestado?', ['Desligar este computador', 'Apagar o programa', 'Nada'], 0]] },
];
R.rota('/aprender', function (el) {
  const prog = (R.prefs().formacao) || {};
  const feitas = R.LICOES.filter(l => (prog[l.id] || 0) >= 70).length;
  el.innerHTML = R.cabPagina('Formação e Auto-avaliação', 'Lições curtas sobre o programa, cada uma com três perguntas. Com pelo menos 70% em todas, pode guardar o certificado interno de conclusão.', `<a class="btn" href="#/guia">${R.ic('book-open', 'p')} Guião do Utilizador</a>`) +
    `<div class="cartao"><div class="progresso" style="height:10px"><i style="width:${Math.round(100 * feitas / R.LICOES.length)}%"></i></div><p class="mudo" style="margin:6px 0 0">${feitas} de ${R.LICOES.length} lições concluídas.${feitas === R.LICOES.length ? ' Parabéns!' : ''}</p>${feitas === R.LICOES.length ? `<button class="btn prim" id="ap-cert" style="margin-top:8px">${R.ic('award', 'p')} Guardar o Certificado (Word)</button>` : ''}</div>
     <div class="grelha g2">${R.LICOES.map(l => `<div class="cartao licao"><h3>${R.ic(l.ic, 'p')} ${R.esc(l.t)} ${(prog[l.id] || 0) >= 70 ? '<span class="etiqueta verde">concluída</span>' : prog[l.id] != null ? `<span class="etiqueta lar">${prog[l.id]}%</span>` : ''}</h3><p>${R.esc(l.texto)}</p><button class="btn ${(prog[l.id] || 0) >= 70 ? '' : 'prim'}" data-lic="${l.id}">${R.ic('list-checks', 'p')} ${(prog[l.id] || 0) >= 70 ? 'Repetir' : 'Fazer'} a Auto-avaliação</button></div>`).join('')}</div>`;
  el.querySelectorAll('[data-lic]').forEach(b => b.onclick = async () => {
    const l = R.LICOES.find(x => x.id === b.dataset.lic);
    const r = await R.modal({ titulo: 'Auto-avaliação – ' + l.t, largura: 'largo', corpo: l.p.map(([q, ops], i) => `<fieldset class="quiz nao-titular"><legend>${i + 1}. ${R.esc(q)}</legend>${ops.map((o, j) => `<label class="chk"><input type="radio" name="q${i}" value="${j}"> ${R.esc(o)}</label>`).join('')}</fieldset>`).join(''),
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Corrigir', cls: 'prim', acc: m => { const resp = l.p.map((_, i) => { const x = m.querySelector(`input[name="q${i}"]:checked`); return x ? +x.value : -1; }); if (resp.includes(-1)) { R.aviso('Responda a todas as perguntas.', 'erro'); return false; } return resp; } }] });
    if (!r) return;
    const certas = r.filter((x, i) => x === l.p[i][2]).length; const pct = Math.round(100 * certas / l.p.length);
    const novo = Object.assign({}, prog, { [l.id]: Math.max(pct, prog[l.id] || 0) });
    await R.guardarPrefs({ formacao: novo });
    await R.modal({ titulo: pct >= 70 ? 'Lição concluída' : 'Quase lá', largura: 'estreito', corpo: `<p style="font-size:1.4em;margin:0"><b>${certas} de ${l.p.length}</b> (${pct}%)</p>${l.p.map(([q, ops, c], i) => `<p>${r[i] === c ? '✅' : '❌'} ${R.esc(q)}<br><small class="mudo">Resposta certa: ${R.esc(ops[c])}</small></p>`).join('')}`, botoes: [{ l: 'Fechar', v: null }] });
    R.encaminhar();
  });
  const c = R.$('#ap-cert'); if (c) c.onclick = () => { const i = R.cfg.instituicao || {}; R.baixarWord('Certificado Interno - ' + R.eu.nome, R.cabecalhoDoc('CERTIFICADO INTERNO DE CONCLUSÃO') + `<div class="doc"><p style="text-align:justify;text-indent:0">Certifica-se que <b>${R.esc(R.eu.nome)}</b> concluiu a formação de utilização do Sistema de Gestão de Recursos Humanos (SGRH-Marávia), versão ${R.versao}, com aproveitamento em todas as lições: ${R.LICOES.map(l => R.esc(l.t)).join(', ')}.</p><p style="text-align:center;margin-top:30px">${R.esc(i.local || 'Marávia')}, ${R.extenso(R.hoje())}</p><p style="text-align:center;margin-top:28px">${R.esc(i.cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}</p><p style="text-align:center;margin-top:40px">_______________________________</p><p style="text-align:center">${R.nomeAss(i, 'chefeRH')}</p></div>`, 'Certificado Interno de Conclusão', { assunto: 'Formação no SGRH-Marávia', palavras: 'Certificado, Formação, SGRH-Marávia', categoria: 'Certificado' }); };
});

/* ======================= Sucessão nos cargos de direcção e chefia ======================= */
R.eChefia = f => /director|directora|chefe|coordenador|delegado|gestor/i.test(f.funcao || '');
R.rota('/sucessao', function (el) {
  const fs = R.dados.funcionarios.filter(R.activo);
  const chefes = R.ordenarPor(fs.filter(R.eChefia), f => R.dataAposentacao(f) || '9999');
  const anos = f => { const d = R.dataAposentacao(f); return d ? Math.round((new Date(d) - new Date()) / (365.25 * 864e5) * 10) / 10 : null; };
  el.innerHTML = R.cabPagina('Sucessão nos Cargos de Chefia', 'Cargos de direcção e chefia, data prevista de aposentação do titular e possíveis substitutos (escolhidos pelo Administrador). Ajuda a preparar a passagem de pastas a tempo.') +
    `<div class="grelha g3"><div class="kpi"><span class="rot">Cargos de direcção e chefia</span><span class="val">${chefes.length}</span></div><div class="kpi ${chefes.filter(f => (anos(f) ?? 99) < 3).length ? 'alerta' : ''}"><span class="rot">Titulares a menos de 3 anos da aposentação</span><span class="val">${chefes.filter(f => (anos(f) ?? 99) < 3).length}</span></div><div class="kpi"><span class="rot">Cargos sem substituto indicado</span><span class="val">${chefes.filter(f => !(f.sucessores || []).length).length}</span></div></div>
    <div class="cartao" style="margin-top:16px"><div id="t-suc"></div></div>`;
  R.tabela(R.$('#t-suc'), { linhas: chefes, nomeExport: 'Sucessão nos cargos de chefia', cols: [{ l: 'Cargo', k: 'funcao' }, { l: 'Titular', k: 'nome' }, { l: 'Local', v: R.local }, { l: 'Aposentação prevista', v: f => R.dataAposentacao(f), f: f => { const a = anos(f); return `${R.fd(R.dataAposentacao(f))} ${a != null && a < 3 ? `<span class="etiqueta ${a < 1 ? 'verm' : 'lar'}">${R.num(Math.max(0, a), 1)} anos</span>` : ''}`; } }, { l: 'Possíveis substitutos', v: f => (f.sucessores || []).map(id => (R.porId('funcionarios', id) || {}).nome).join(', '), f: f => (f.sucessores || []).map(id => R.esc((R.porId('funcionarios', id) || {}).nome || '')).join('<br>') || '<span class="mudo">–</span>' }], aoClicar: id => R.pode('editar') && R.escolherSucessores(R.porId('funcionarios', id)) });
});
R.escolherSucessores = async function (f) {
  const cand = R.ordenarPor(R.dados.funcionarios.filter(x => R.activo(x) && x.id !== f.id && (x.unidadeId === f.unidadeId || R.eChefia(x) || (+x.nivelTSU || 0) >= (+f.nivelTSU || 0) - 1)), x => x.nome);
  const sel = new Set(f.sucessores || []);
  const r = await R.modal({ titulo: 'Possíveis Substitutos – ' + (f.funcao || ''), largura: 'largo', corpo: `<p class="mudo" style="margin-top:0">Titular: <b>${R.esc(f.nome)}</b> · ${R.esc(R.local(f))}. Escolha até 3 pessoas (mesmo local, outras chefias ou nível igual ou próximo).</p><input id="su-q" type="search" placeholder="Procurar…" style="width:100%;margin-bottom:8px"><div id="su-l" style="max-height:340px;overflow:auto"></div>`,
    aoAbrir: m => { const pin = () => { const q = R.semAcento(m.querySelector('#su-q').value); m.querySelector('#su-l').innerHTML = cand.filter(x => !q || R.semAcento(x.nome).includes(q)).slice(0, 300).map(x => `<label class="chk" style="display:flex;gap:8px;padding:3px"><input type="checkbox" data-id="${x.id}" ${sel.has(x.id) ? 'checked' : ''}> ${R.esc(x.nome)} <small class="mudo">${R.esc(x.carreira || '')} · ${R.esc(R.local(x))}${x.funcao ? ' · ' + R.esc(x.funcao) : ''}</small></label>`).join(''); m.querySelectorAll('[data-id]').forEach(i => i.onchange = () => { if (i.checked && sel.size >= 3) { i.checked = false; return R.aviso('No máximo 3.', 'erro'); } i.checked ? sel.add(i.dataset.id) : sel.delete(i.dataset.id); }); }; m.querySelector('#su-q').oninput = pin; pin(); },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async () => { await R.gravar('funcionarios', Object.assign({}, f, { sucessores: Array.from(sel) })); } }] });
  if (r) R.encaminhar();
};

/* ======================= Análise de Pessoas ======================= */
R.rota('/analise', function (el) {
  const fs = R.dados.funcionarios; const act = fs.filter(R.activo); const ano = new Date().getFullYear();
  const saidas = R.dados.movimentos.filter(m => /aposenta|exonera|falec|demiss|transfer.*(sa|para fora)|cessa/i.test(m.tipo || '') && (m.data || '').startsWith(String(ano - 1)));
  const entradas = fs.filter(f => (f.dataIngresso || '').startsWith(String(ano - 1)));
  const rot = act.length ? 100 * saidas.length / act.length : 0;
  const ausAno = R.dados.ausencias.filter(a => (a.inicio || '').startsWith(String(ano)) && !/f[ée]rias/i.test(a.tipo || ''));
  const diasAus = ausAno.reduce((s, a) => s + (+a.dias || 1), 0);
  const absent = act.length ? 100 * diasAus / (act.length * 220) : 0;
  const chefes = act.filter(R.eChefia);
  const tCar = act.map(f => R.tempoServico(f)).filter(x => x > 0);
  el.innerHTML = R.cabPagina('Análise de Pessoas', 'Indicadores de gestão de pessoas: estrutura etária, rotatividade, absentismo, tempo de serviço e equilíbrio de género nas chefias.') +
    `<div class="grelha g4"><div class="kpi"><span class="rot">Efectivo activo</span><span class="val">${act.length}</span><span class="sub">${R.pct(act.filter(f => f.sexo === 'F').length, act.length)} mulheres</span></div>
     <div class="kpi"><span class="rot">Rotatividade ${ano - 1}</span><span class="val">${R.num(rot, 1)}%</span><span class="sub">${saidas.length} saídas · ${entradas.length} entradas</span></div>
     <div class="kpi"><span class="rot">Absentismo ${ano} (sem férias)</span><span class="val">${R.num(absent, 1)}%</span><span class="sub">${R.num(diasAus)} dias registados</span></div>
     <div class="kpi"><span class="rot">Mulheres nas chefias</span><span class="val">${R.pct(chefes.filter(f => f.sexo === 'F').length, chefes.length)}</span><span class="sub">${chefes.length} cargos</span></div></div>
    <div class="grelha g2" style="margin-top:16px"><div class="cartao"><h3>Pirâmide Etária</h3><div class="graf" style="height:320px"><canvas id="an-pir"></canvas></div></div>
     <div class="cartao"><h3>Tempo de Serviço</h3><div class="graf" style="height:320px"><canvas id="an-ts"></canvas></div><p class="mudo">Média: ${tCar.length ? R.num(tCar.reduce((a, b) => a + b, 0) / tCar.length, 1) : '–'} anos.</p></div></div>
    <div class="grelha g2"><div class="cartao"><h3>Aposentações Previstas (5 Anos)</h3><div class="graf" style="height:260px"><canvas id="an-ap"></canvas></div></div>
     <div class="cartao"><h3>Ausências por Tipo (${ano})</h3><div class="graf" style="height:260px"><canvas id="an-aus"></canvas></div></div></div>`;
  const C = R.CORES || ['#13684b', '#c9a227', '#2563eb', '#b4235a'];
  const faixas = ['< 25', '25–29', '30–34', '35–39', '40–44', '45–49', '50–54', '55–59', '60–64', '≥ 65'];
  const fx = i => i < 25 ? 0 : i >= 65 ? 9 : 1 + Math.floor((i - 25) / 5);
  const h = Array(10).fill(0), m = Array(10).fill(0); act.forEach(f => { const i = R.idade(f); if (i == null || isNaN(i)) return; (f.sexo === 'F' ? m : h)[fx(i)]++; });
  const rotAbs = { id: 'rotAbs', afterDatasetsDraw(ch) { const cx = ch.ctx; cx.save(); cx.font = '600 11px Segoe UI, sans-serif'; cx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--tinta') || '#222'; ch.data.datasets.forEach((d, di) => ch.getDatasetMeta(di).data.forEach((b, i) => { const v = Math.abs(d.data[i]); if (!v) return; cx.textAlign = d.data[i] < 0 ? 'right' : 'left'; cx.textBaseline = 'middle'; cx.fillText(String(v), b.x + (d.data[i] < 0 ? -4 : 4), b.y); })); cx.restore(); } };
  R.grafico(R.$('#an-pir'), { type: 'bar', plugins: [rotAbs], data: { labels: faixas, datasets: [{ label: 'Homens', data: h.map(x => -x), backgroundColor: C[0] }, { label: 'Mulheres', data: m, backgroundColor: C[1] }] }, options: { indexAxis: 'y', maintainAspectRatio: false, layout: { padding: { left: 24, right: 24 } }, scales: { x: { stacked: true, ticks: { callback: v => Math.abs(v) } }, y: { stacked: true, reverse: true } }, plugins: { rotulos: false, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + Math.abs(c.raw) } } } } });
  const tsF = ['< 5', '5–9', '10–14', '15–19', '20–24', '25–29', '≥ 30']; const ts = Array(7).fill(0); tCar.forEach(t => ts[Math.min(6, Math.floor(t / 5))]++);
  R.grafico(R.$('#an-ts'), { type: 'bar', data: { labels: tsF, datasets: [{ label: 'Funcionários', data: ts, backgroundColor: C[2] }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } });
  const ap = [0, 1, 2, 3, 4].map(k => act.filter(f => (R.dataAposentacao(f) || '').startsWith(String(ano + k))).length);
  R.grafico(R.$('#an-ap'), { type: 'bar', data: { labels: [0, 1, 2, 3, 4].map(k => String(ano + k)), datasets: [{ label: 'Aposentações', data: ap, backgroundColor: C[3] }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } });
  const porT = {}; ausAno.forEach(a => porT[a.tipo || 'Outro'] = (porT[a.tipo || 'Outro'] || 0) + (+a.dias || 1));
  R.grafico(R.$('#an-aus'), { type: 'bar', data: { labels: Object.keys(porT), datasets: [{ label: 'Dias', data: Object.values(porT), backgroundColor: C[0] }] }, options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } } } });
});

/* ======================= Necessidades de professores por escola ======================= */
R.rota('/necessidades', function (el) {
  const racio = +R.cfg.racioAlunoProfessor || 50;
  const act = R.dados.funcionarios.filter(R.activo);
  const linhas = R.dados.unidades.filter(u => u.activa !== false && +u.alunos > 0).map(u => {
    const doc = act.filter(f => f.unidadeId === u.id && R.emSala(f)).length;
    const nec = Math.ceil(+u.alunos / racio);
    return { id: u.id, nome: u.nome, alunos: +u.alunos, turmas: +u.turmas || '', docentes: doc, racio: doc ? +u.alunos / doc : null, necessarios: nec, saldo: doc - nec };
  });
  const defice = linhas.filter(l => l.saldo < 0).reduce((s, l) => s - l.saldo, 0), exc = linhas.filter(l => l.saldo > 0).reduce((s, l) => s + l.saldo, 0);
  el.innerHTML = R.cabPagina('Necessidades de Professores', `Compara os professores em sala de aula com os alunos de cada escola (rácio de referência: ${racio} alunos por professor, mudável na Configuração). Ajuda a propor colocações e a planear o concurso.`) +
    `<div class="grelha g3"><div class="kpi ${defice ? 'alerta' : ''}"><span class="rot">Professores em falta</span><span class="val">${defice}</span></div><div class="kpi"><span class="rot">Professores acima do necessário</span><span class="val">${exc}</span></div><div class="kpi"><span class="rot">Escolas com dados de alunos</span><span class="val">${linhas.length}</span></div></div>
    <div class="cartao" style="margin-top:16px">${R.pode('admin') ? `<div class="barra-filtros"><label>Rácio de referência<input type="number" id="nc-r" value="${racio}" min="10" max="120" style="width:90px"></label><button class="btn peq" id="nc-g">Aplicar</button></div>` : ''}<div id="t-nec"></div></div>`;
  R.tabela(R.$('#t-nec'), { linhas, nomeExport: 'Necessidades de professores', ord: 6, cols: [{ l: 'Escola', k: 'nome' }, { l: 'Alunos', k: 'alunos', num: true }, { l: 'Turmas', k: 'turmas', num: true }, { l: 'Professores em sala', k: 'docentes', num: true }, { l: 'Alunos por professor', num: true, v: l => l.racio || 0, f: l => l.racio ? R.num(l.racio, 1) : '–' }, { l: 'Necessários', k: 'necessarios', num: true }, { l: 'Saldo', num: true, v: l => l.saldo, f: l => `<span class="etiqueta ${l.saldo < 0 ? 'verm' : l.saldo > 0 ? 'azul' : 'verde'}">${l.saldo > 0 ? '+' : ''}${l.saldo}</span>` }], aoClicar: id => R.irPara('#/unidade/' + id) });
  const g = R.$('#nc-g'); if (g) g.onclick = async () => { const cfg = Object.assign({}, R.cfg, { racioAlunoProfessor: +R.$('#nc-r').value || 50 }); await R.gravarConfig(cfg); R.encaminhar(); };
});

/* ======================= Menu e arranque ======================= */
(function () {
  const add = (grupo, item, depoisDe) => { const g = R.MENU.find(x => x[0] === grupo); if (!g || g[1].some(i => i[0] === item[0])) return; const k = depoisDe ? g[1].findIndex(i => i[0] === depoisDe) : -1; if (k >= 0) g[1].splice(k + 1, 0, item); else g[1].push(item); };
  add('Planificação e Relatórios', ['#/analise', 'pie-chart', 'Análise de Pessoas'], '#/evolucao');
  add('Planificação e Relatórios', ['#/necessidades', 'school', 'Necessidades de Professores'], '#/analise');
  add('Carreira e Desempenho', ['#/sucessao', 'target', 'Sucessão nos Cargos de Chefia']);
  add('Conhecimento', ['#/guia', 'book-open', 'Guião do Utilizador'], '#/biblioteca');
  add('Conhecimento', ['#/aprender', 'graduation-cap', 'Formação e Auto-avaliação'], '#/guia');
  const ia = R.iniciarApp;
  R.iniciarApp = async function () {
    const p0 = R.eu && R.eu.prefs;
    if (!location.hash && p0 && p0.inicio && p0.inicio !== '#/painel') location.hash = p0.inicio;
    if (R.eu && !R.eu.tema && !(p0 && p0.tema)) { try { if (!localStorage.getItem('sgrh-tema')) R.aplicarTema('auto'); } catch (e) { } }
    await ia.apply(this, arguments);
    R.aplicarPrefs();
    const bt = R.$('#btn-tema'); if (bt) { bt.onclick = () => R.preferencias(); bt.title = 'Preferências e tema'; }
    R.pintarSinoNotif();
  };
})();

/* ======================= Indicador de carregamento ======================= */
(function () {
  const api = R.api; let n = 0, t = null;
  const barra = document.createElement('div'); barra.id = 'barra-carga'; document.body.appendChild(barra);
  R.api = async function (url, op) {
    n++; if (!t) t = setTimeout(() => barra.classList.add('activa'), 350);
    try { return await api.apply(this, arguments); }
    finally { if (--n <= 0) { n = 0; clearTimeout(t); t = null; barra.classList.remove('activa'); } }
  };
})();

/* ======================= Listas de sugestões dos campos (folha «Listas Suspensas» do modelo POEMA) ======================= */
R.CAMPOS_LISTAS = [['funcao', 'Função exercida', ['FUNCAO', 'FUNÇÃO']], ['disciplina', 'Classe / disciplina leccionada', ['DISCIPLINA']], ['especialidade', 'Área / especialidade', ['TIPO FORMAÇÃO', 'TIPO FORMACAO', 'AREA']], ['habProfissionais', 'Habilitações profissionais', ['FORM. PROF/EDUC', 'FORMAÇÃO PROFISSIONAL']], ['habLiterarias', 'Habilitações literárias', ['HABILITAÇÕES', 'NIVEL ACADEMICO']]];
R.LISTAS_POEMA = {
  funcao: ['Administração Estatal', 'Agente de Serviço', 'Chefe de Departamento Provincial', 'Chefe de Gabinete', 'Chefe de Repartição Distrital', 'Chefe de Repartição Provincial', 'Chefe da Secretaria Distrital', 'Chefe da Secretaria Provincial', 'Director de Escola', 'Director de Internato', 'Director Adjunto Administrativo', 'Director Adjunto Pedagógico', 'Director do Serviço Distrital', 'Inspector', 'Inspector Chefe', 'Professor', 'Secretariado', 'Secretário Executivo', 'Secretário Particular', 'Técnico de Repartição'],
  disciplina: ['1ª Classe', '2ª Classe', '3ª Classe', '4ª Classe', '5ª Classe', '6ª Classe', '7ª Classe', '8ª Classe', '9ª Classe', '10ª Classe', '11ª Classe', '12ª Classe', 'Bloco 1', 'Bloco 2', 'Bloco 3', 'Bloco 4', 'Administração Pública', 'Agricultura', 'Biologia', 'Contabilidade', 'Desenho', 'Educação de Adultos', 'Educação Física e Desporto', 'Educação Visual', 'Electrotecnia', 'Ensino Básico', 'Filosofia', 'Física', 'Francês', 'Geografia', 'História', 'Informática', 'Inglês', 'Matemática', 'Português', 'Psicopedagogia', 'Química'],
  especialidade: ['Administração, Contabilidade e Finanças', 'Administração Pública', 'Agricultura', 'Antropologia', 'Biologia', 'Construção Civil', 'Contabilidade', 'Desenho', 'Direito e Ciência Política', 'Educação de Adultos', 'Educação Física e Desporto', 'Educação Infantil', 'Educação Visual', 'Electrotecnia', 'Engenharia', 'Ensino Básico', 'Estudos Gerais', 'Filosofia', 'Física', 'Francês', 'Geografia', 'Gestão', 'História', 'Informática', 'Inglês', 'Máquinas e Ferramentas', 'Marcenaria e Carpintaria', 'Matemática', 'Planificação, Administração e Gestão da Educação', 'Português', 'Psicologia Escolar', 'Psicopedagogia', 'Química'],
  habProfissionais: ['Magistério Primário', '10ª + 1', '10ª + 2', '12ª + 1', '12ª + 3', '6ª + 2 / 8ª + 2', '7ª + 3', '9ª + 2', '9ª + 3 (IMP)', 'CFPP 6ª + 1', 'CFPP 6ª + 3', 'EHPP 4ª + 4', 'IMAP', 'INEF', 'UEM/CFP 10ª/11ª', 'UEM/CFP 5ª/6ª', 'UEM/CFP 7ª/9ª', 'Bacharelato', 'Licenciatura', 'Mestrado', 'Doutoramento', 'Formação no estrangeiro', 'Sem formação pedagógica'],
  habLiterarias: ['5ª Classe', '6ª Classe', '7ª Classe', '9ª Classe', '10ª Classe', '12ª Classe', 'Bacharelato', 'Licenciatura', 'Mestrado', 'Doutoramento'],
};
R.listaSugestoes = k => {
  const l = (R.cfg.listas || {})[k]; if (!(Array.isArray(l) && l.length)) return R.LISTAS_POEMA[k] || [];
  // 2.8 – listas gravadas na 2.7: corrigir nomes antigos e juntar os valores novos
  const corr = l.map(x => x === 'Director dos Serviços Distritais' ? 'Director do Serviço Distrital' : x).filter(x => !/^UP – (Bacharelato|Licenciatura)$/.test(x));
  return R.cfg.listasVersao >= 2 ? corr : R.uniq(corr.concat(R.LISTAS_POEMA[k] || []));
};
(function () {
  const ch = R.campoHtml;
  R.campoHtml = function (c, doc) {
    if (c && c.t === 'datalist' && R.CAMPOS_LISTAS.some(x => x[0] === c.k)) {
      const base = c.op; c = Object.assign({}, c, { op: () => R.uniq(R.opcoes(base).map(x => x[0]).concat(R.listaSugestoes(c.k))).filter(Boolean) });
    }
    return ch.call(this, c, doc);
  };
})();
R.rota('/listas', function (el) {
  if (!R.pode('admin')) { el.innerHTML = '<div class="caixa-info aviso">Sem permissão.</div>'; return; }
  const ls = Object.assign({}, R.cfg.listas || {});
  el.innerHTML = R.cabPagina('Listas de Sugestões', 'Valores sugeridos ao escrever nos campos das fichas (função, disciplina, área, habilitações). Vêm da folha «Listas Suspensas» da Base de Dados de RH e podem ser editados aqui ou importados de um ficheiro Excel. Nos campos continua a ser possível escrever outro valor.', `<button class="btn" id="ls-imp">${R.ic('upload', 'p')} Importar do Excel</button><input type="file" id="ls-fic" accept=".xlsx,.xls,.ods" hidden><button class="btn" id="ls-repor">Repor as Listas Originais</button><button class="btn prim" id="ls-grv">${R.ic('check', 'p')} Gravar</button>`) +
    `<div class="grelha g2">${R.CAMPOS_LISTAS.map(([k, l]) => `<div class="cartao"><h3>${R.esc(l)}</h3><textarea data-lista="${k}" rows="10" style="width:100%">${R.esc(R.listaSugestoes(k).join('\n'))}</textarea><p class="mudo" style="margin:4px 0 0">Um valor por linha.</p></div>`).join('')}</div>`;
  const ler = () => { el.querySelectorAll('[data-lista]').forEach(t => { ls[t.dataset.lista] = R.uniq(t.value.split('\n').map(x => x.trim()).filter(Boolean)); }); return ls; };
  R.$('#ls-grv').onclick = async () => { await R.gravarConfig(Object.assign({}, R.cfg, { listas: ler(), listasVersao: 2 })); R.aviso('Listas gravadas.', 'ok'); };
  R.$('#ls-repor').onclick = () => { el.querySelectorAll('[data-lista]').forEach(t => t.value = (R.LISTAS_POEMA[t.dataset.lista] || []).join('\n')); R.aviso('Repostas as listas originais – carregue em Gravar para ficar.'); };
  R.$('#ls-imp').onclick = () => R.$('#ls-fic').click();
  R.$('#ls-fic').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const nome = wb.SheetNames.find(n => /listas|sugest/i.test(n)) || wb.SheetNames[0];
      const m = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, defval: '' });
      const cab = (m[0] || []).map(x => R.semAcento(String(x)).toUpperCase().trim());
      let n = 0;
      R.CAMPOS_LISTAS.forEach(([k, , nomes]) => {
        const j = cab.findIndex(h => nomes.some(x => R.semAcento(x).toUpperCase() === h)); if (j < 0) return;
        const vals = m.slice(1).map(r => String(r[j] == null ? '' : r[j]).replace(/ /g, ' ').trim()).filter(v => v && v !== '0' && !/^outro/i.test(v));
        const t = el.querySelector(`[data-lista="${k}"]`); t.value = R.uniq(t.value.split('\n').map(x => x.trim()).filter(Boolean).concat(vals)).join('\n'); n += vals.length;
      });
      R.aviso(`Lidos ${n} valores da folha «${nome}». Reveja e carregue em Gravar.`, 'ok');
    } catch (er) { R.erro(er); }
  };
});
(function () { const g = R.MENU.find(x => x[0] === 'Administração'); if (g && !g[1].some(i => i[0] === '#/listas')) g[1].splice(Math.max(0, g[1].findIndex(i => i[0] === '#/importar') + 1), 0, ['#/listas', 'list', 'Listas de Sugestões', 'admin']); })();

/* ======================= Mudar de conta (ex.: para a conta institucional) ======================= */
R.envolverRota = function (caminho, depois) { const r = R.rotas.find(x => x.re.test(caminho)); if (!r) return; const fn = r.fn; r.fn = async function (el, ...a) { await fn.call(this, el, ...a); if (el.isConnected) await depois(el, ...a); }; };
R.envolverRota('/sincronizacao', function (el) {
  if (!R.pode('maximo')) return;
  const c = document.createElement('div'); c.className = 'cartao';
  c.innerHTML = `<h3>${R.ic('arrow-right-left', 'p')} Mudar para Outra Conta (por exemplo, a conta institucional)</h3>
    <p class="mudo" style="margin-top:0">Os dados, as contas e as palavras-passe continuam iguais. Os outros computadores passam sozinhos para a conta nova na sincronização seguinte – não é preciso reinstalar. Siga primeiro os passos do LEIA-ME (secção «Mudar de conta»).</p>
    <ol class="passos-mig"><li>Na conta nova, crie a pasta e o script com o <a href="#" id="mg-cod">código do script</a> (já leva o segredo deste sistema) e publique a implementação.</li><li>Cole abaixo a ligação da implementação nova e a ligação da pasta nova.</li><li>Carregue em «Testar» e depois em «Mudar Agora».</li></ol>
    <div class="form"><div class="campo w3"><label>Ligação da implementação nova</label><input id="mg-impl" type="password" autocomplete="off" placeholder="cole aqui"></div><div class="campo w3"><label>Ligação da pasta nova</label><input id="mg-pasta" type="password" autocomplete="off" placeholder="cole aqui"></div></div>
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="mg-testar">${R.ic('check', 'p')} Testar</button><button class="btn prim" id="mg-mudar" disabled>${R.ic('arrow-right-left', 'p')} Mudar Agora</button></div><div id="mg-res" style="margin-top:10px"></div>`;
  el.appendChild(c);
  const corpo = () => ({ impl: c.querySelector('#mg-impl').value, pasta: c.querySelector('#mg-pasta').value });
  c.querySelector('#mg-cod').onclick = async e => {
    e.preventDefault();
    let seg; try { seg = (await R.api('/api/sync/codigo-segredo')).segredo; } catch (er) { return R.erro(er); }
    const cod = R.codigoAppsScript().replace("const SEGREDO = 'mude-este-segredo';", 'const SEGREDO = ' + JSON.stringify(seg) + ';');
    R.modal({ titulo: 'Código do Script para a Conta Nova', largura: 'mlargo', corpo: `<p class="mudo" style="margin-top:0">Este código já leva o segredo deste sistema. Não o partilhe: cole-o só no projecto do script da conta nova.</p><pre class="codigo" style="max-height:55vh;overflow:auto">${R.esc(cod)}</pre>`, botoes: [{ l: 'Copiar', acc: async () => { await navigator.clipboard.writeText(cod); R.aviso('Código copiado.', 'ok'); return false; } }, { l: 'Fechar', v: null }] });
  };
  c.querySelector('#mg-testar').onclick = async () => { const res = c.querySelector('#mg-res'); res.innerHTML = '<div class="caixa-info">A testar a conta nova…</div>'; try { await R.api('/api/sync/migrar', { method: 'POST', corpo: corpo() }); res.innerHTML = '<div class="caixa-info">A conta nova responde e aceita o segredo deste sistema. Pode mudar.</div>'; c.querySelector('#mg-mudar').disabled = false; } catch (er) { res.innerHTML = `<div class="caixa-info aviso">${R.esc(er.message)}</div>`; } };
  c.querySelector('#mg-mudar').onclick = async () => {
    if (!await R.confirmar('Copiar todos os dados para a conta nova e passar a usá-la em todos os computadores? A conta antiga fica intacta (pode ser apagada mais tarde, quando todos os computadores tiverem passado).')) return;
    const res = c.querySelector('#mg-res'); res.innerHTML = `<div class="caixa-info">${R.ic('loader', 'p roda')} A copiar tudo para a conta nova… pode demorar alguns minutos.</div>`;
    try { const r = await R.api('/api/sync/migrar', { method: 'POST', corpo: Object.assign(corpo(), { confirmar: true }) }); res.innerHTML = `<div class="caixa-info">Feito: ${(r.resumo || {}).enviados || 0} elemento(s) enviados para a conta nova.${r.avisoDeixado ? ' Os outros computadores mudam na próxima sincronização.' : ' Atenção: não foi possível deixar o aviso na conta antiga – gere de novo o pacote de instalação para os outros computadores.'} Gere também um pacote de instalação novo (já com a conta nova).</div>`; R.notificar('sync', 'Conta mudada', 'O sistema passou a usar a conta nova.', '#/sincronizacao'); }
    catch (er) { res.innerHTML = `<div class="caixa-info aviso">${R.esc(er.message)}</div>`; }
  };
});

/* ======================= Evolução: cada número do passado liga-se às pessoas ======================= */
R.envolverRota('/evolucao', function (el) {
  const anoAct = new Date().getFullYear(); const st = R.estado.evo || {};
  const filtros = { todos: null, docentes: R.eDocente, naoDocentes: f => !R.eDocente(f), mulheres: f => f.sexo === 'F' };
  el.querySelectorAll('.tab tbody tr').forEach(tr => {
    const a = +((tr.cells[0] || {}).textContent || 0); if (!a || a > anoAct) return;
    tr.style.cursor = 'pointer'; tr.title = 'Ver as pessoas contadas em ' + a + ' e lançar os números oficiais detalhados';
    tr.onclick = () => R.pessoasDoAno(a, filtros[st.grupo || 'todos']);
  });
  const nota = document.createElement('p'); nota.className = 'mudo'; nota.innerHTML = R.ic('mouse-pointer-click', 'p') + ' Clique num ano da tabela para ver as pessoas contadas e lançar os números oficiais desse ano (por sexo e por grupo).';
  const t = el.querySelector('.tabela-env'); if (t) t.after(nota);
});
R.pessoasDoAno = async function (ano, filtro) {
  const l = R.ordenarPor(R.efectivoEm(ano, filtro), f => f.nome);
  const det = ((R.cfg.efectivoHistoricoDet || {})[ano]) || {};
  const calc = { h: l.filter(f => f.sexo === 'M').length, m: l.filter(f => f.sexo === 'F').length, doc: l.filter(R.eDocente).length, nd: l.filter(f => !R.eDocente(f)).length };
  const linha = (k, rot) => `<tr><td>${rot}</td><td class="num">${calc[k]}</td><td><input type="number" min="0" data-det="${k}" value="${det[k] == null ? '' : det[k]}" style="width:90px"></td><td class="num">${det[k] != null && det[k] !== '' ? (calc[k] - det[k] > 0 ? '+' : '') + (calc[k] - det[k]) : ''}</td></tr>`;
  const r = await R.modal({ titulo: `Efectivo em 31 de Dezembro de ${ano}`, largura: 'largo', corpo: `<div class="grelha g2"><div><h4 style="margin-top:0">Números do ano</h4><table class="simples"><tr><th></th><th class="num">Na base</th><th>Oficial</th><th class="num">Diferença</th></tr>${linha('h', 'Homens')}${linha('m', 'Mulheres')}${linha('doc', 'Docentes')}${linha('nd', 'Não docentes')}</table><p class="mudo">O número oficial vem do levantamento ou relatório desse ano. A diferença mostra quantas pessoas faltam (ou sobram) na base para esse ano – registe as datas de ingresso e de saída para que a base coincida.</p></div>
    <div><h4 style="margin-top:0">${l.length} pessoa(s) contadas</h4><div style="max-height:360px;overflow:auto"><table class="simples"><tr><th>Nome</th><th>Carreira</th><th>Entrada</th><th>Saída</th></tr>${l.map(f => `<tr><td><a href="#/funcionario/${f.id}">${R.esc(f.nome)}</a></td><td>${R.esc(f.carreira || '')}</td><td>${R.fd(R.dataEntrada(f))}</td><td>${R.fd(R.dataSaidaEfectivo(f))}</td></tr>`).join('')}</table></div></div></div>`,
    aoAbrir: (m, fechar) => m.querySelectorAll('a').forEach(a => a.addEventListener('click', () => fechar(null))),
    botoes: [{ l: 'Fechar', v: null }, { l: 'Excel', v: 'xls' }, R.pode('admin') ? { l: 'Gravar Números Oficiais', cls: 'prim', acc: m => { const d = {}; m.querySelectorAll('[data-det]').forEach(i => { if (i.value !== '') d[i.dataset.det] = +i.value; }); return { det: d }; } } : null].filter(Boolean) });
  if (r === 'xls') R.exportarExcel('Efectivo em ' + ano, [{ nome: 'Efectivo ' + ano, linhas: [['Nome', 'Sexo', 'Carreira', 'Local', 'Entrada', 'Saída']].concat(l.map(f => [f.nome, f.sexo || '', f.carreira || '', R.local(f), R.fd(R.dataEntrada(f)), R.fd(R.dataSaidaEfectivo(f))])) }], { titulo: 'Efectivo em 31 de Dezembro de ' + ano });
  if (r && r.det) { const cfg = Object.assign({}, R.cfg); cfg.efectivoHistoricoDet = Object.assign({}, cfg.efectivoHistoricoDet || {}, { [ano]: r.det }); if (r.det.h != null && r.det.m != null) cfg.efectivoHistorico = Object.assign({}, cfg.efectivoHistorico || {}, { [ano]: r.det.h + r.det.m }); await R.gravarConfig(cfg); R.encaminhar(); }
};

/* ======================= Configuração: mensagens e planeamento ======================= */
R.envolverRota('/configuracao', function (el) {
  if (!R.pode('admin')) return;
  const ms = R.cfg.mensagens || {};
  const c = document.createElement('div'); c.className = 'cartao';
  c.innerHTML = `<h3>${R.ic('message-circle', 'p')} Mensagens e Planeamento</h3>${R.form([{ k: 'diasAnexos', l: 'Dias de guarda dos anexos das mensagens', t: 'number', w: 2, ajuda: 'Depois deste prazo os anexos deixam de estar disponíveis (a mensagem fica). Por omissão 30 dias.' }, { k: 'racio', l: 'Alunos por professor (referência)', t: 'number', w: 2, ajuda: 'Usado em Necessidades de Professores.' }], { diasAnexos: ms.diasAnexos || 30, racio: R.cfg.racioAlunoProfessor || 50 })}<button class="btn prim" id="cf27-g" style="margin-top:10px">Gravar</button>`;
  el.appendChild(c);
  c.querySelector('#cf27-g').onclick = async () => { const d = R.lerForm(c); const cfg = Object.assign({}, R.cfg, { mensagens: Object.assign({}, ms, { diasAnexos: Math.max(1, Math.min(365, +d.diasAnexos || 30)) }), racioAlunoProfessor: Math.max(10, Math.min(120, +d.racio || 50)) }); await R.gravarConfig(cfg); };
});

/* ======================= Publicar uma versão: arrastar, novidades lidas do .exe e barra de progresso ======================= */
R.novidadesDoExe = async function (f) {
  const txt = new TextDecoder('utf-8', { fatal: false }).decode(await f.arrayBuffer());
  const mv = /SGRH-Maravia-(\d+\.\d+\.\d+)/i.exec(f.name);
  let versao = mv ? mv[1] : '';
  if (!versao) { const m2 = /versao: '(\d+\.\d+\.\d+)'/.exec(txt); if (m2) versao = m2[1]; }
  if (!versao) return { versao: '', notas: '' };
  const i = txt.indexOf(`v: '${versao}', d: '`); if (i < 0) return { versao, notas: '' };
  const bloco = txt.slice(i, i + 20000);
  const tira = nome => { const k = bloco.indexOf(nome + ': ['); if (k < 0) return []; const fim = bloco.indexOf(']', k); return (bloco.slice(k, fim).match(/'((?:[^'\\]|\\.)*)'/g) || []).map(s => s.slice(1, -1).replace(/\\'/g, "'")); };
  const nov = tira('novidades'), cor = tira('correccoes');
  return { versao, notas: (nov.length ? 'Novidades:\n' + nov.map(x => '• ' + x).join('\n') : '') + (cor.length ? '\n\nCorrecções:\n' + cor.map(x => '• ' + x).join('\n') : '') };
};
R.publicarActualizacao = async function () {
  if (window.SGRH_WEB) return R.aviso('Publicar versões do programa é uma função do computador (SGRH-Marávia.exe).', 'aviso');
  let ok = false, exe = null, chave = null;
  await R.modal({
    titulo: 'Publicar uma Versão Nova', largura: 'largo',
    corpo: `<p class="mudo" style="margin-top:0">Arraste para a caixa o programa novo (.exe), a chave de publicação (.key) e, se quiser, um ficheiro .md ou .txt com as novidades. O número da versão e as novidades são lidos do próprio programa.</p>
      <div class="pub-zona" id="pub-zona">${R.ic('upload')}<b>Largue aqui os ficheiros</b><span class="mudo">ou <a href="#" id="pub-esc">escolha-os</a></span><input type="file" id="pub-fics" multiple hidden accept=".exe,.key,.txt,.md"></div>
      <ul class="pub-lista" id="pub-lista"></ul>
      <div id="pub-f">${R.form([{ k: 'versao', l: 'Número da versão', req: true, w: 2 }, { k: 'obrigatoria', l: 'Actualização obrigatória', t: 'check', w: 2 }, { k: 'prazoDias', l: 'Prazo (dias) para as obrigatórias', t: 'number', w: 2 }, { k: 'notas', l: 'Novidades (o que muda nesta versão)', t: 'textarea', linhas: 7, req: true, w: 6 }], { prazoDias: 7 })}
      <p class="mudo" style="margin:2px 0 0;font-size:12.5px">${R.ic('info', 'p')} <b>Obrigatória</b>: cada computador vê o aviso com os dias que faltam e, terminado o prazo, só volta a sincronizar depois de actualizar. <b>Não obrigatória</b>: o aviso aparece, mas cada utilizador pode adiar ou ignorar esta versão.</p></div>
      <div id="pub-prog" class="oculto"><div class="progresso" style="height:12px"><i id="pub-barra" style="width:0"></i></div><p class="mudo" id="pub-pt" style="margin:4px 0 0"></p></div>`,
    aoAbrir: m => {
      const lista = m.querySelector('#pub-lista');
      const pintar = () => { lista.innerHTML = [exe && `<li>${R.ic('package', 'p')} ${R.esc(exe.name)} <small class="mudo">${R.tamFicheiro(exe.size)}</small></li>`, chave && `<li>${R.ic('key-round', 'p')} ${R.esc(chave.name)}</li>`].filter(Boolean).join(''); };
      const juntar = async fs => {
        for (const f of fs) {
          if (/\.exe$/i.test(f.name)) { exe = f; const n = await R.novidadesDoExe(f).catch(() => ({})); if (n.versao) m.querySelector('[data-k="versao"]').value = n.versao; if (n.notas && !m.querySelector('[data-k="notas"]').value) m.querySelector('[data-k="notas"]').value = n.notas; }
          else if (/\.key$/i.test(f.name)) chave = f;
          else if (/\.(md|txt)$/i.test(f.name)) m.querySelector('[data-k="notas"]').value = (await f.text()).trim();
        }
        pintar();
      };
      const z = m.querySelector('#pub-zona'); R.zonaLargar(z, juntar, 'Largue aqui');
      m.querySelector('#pub-esc').onclick = e => { e.preventDefault(); m.querySelector('#pub-fics').click(); };
      m.querySelector('#pub-fics').onchange = e => juntar(Array.from(e.target.files));
    },
    botoes: [{ l: 'Cancelar', v: null }, {
      l: 'Publicar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m.querySelector('#pub-f'))) return false;
        if (!exe || !chave) { R.aviso('Falta o programa (.exe) ou a chave de publicação (.key).', 'erro'); return false; }
        const d = R.lerForm(m.querySelector('#pub-f')); const kt = await chave.text();
        const fd = new FormData(); Object.entries({ versao: d.versao, obrigatoria: d.obrigatoria ? 'true' : 'false', prazoDias: d.prazoDias || 7, notas: d.notas, chaveTexto: kt }).forEach(([k, v]) => fd.append(k, v)); fd.append('exe', exe);
        m.querySelector('#pub-prog').classList.remove('oculto'); const barra = m.querySelector('#pub-barra'), pt = m.querySelector('#pub-pt');
        await new Promise((ok2, mal) => {
          const x = new XMLHttpRequest(); x.open('POST', '/api/actualizacao/publicar');
          x.upload.onprogress = e => { if (e.lengthComputable) { const p = Math.round(100 * e.loaded / e.total); barra.style.width = Math.min(60, p * 0.6) + '%'; pt.textContent = `A passar o programa: ${p}%`; } };
          // 2.15.0: progresso REAL do envio para a nuvem (parte X de N, MB, velocidade, tempo que falta)
          x.upload.onload = () => {
            barra.style.width = '62%'; pt.textContent = 'Programa recebido. A assinar e a preparar o envio para a nuvem…';
            const mb = v => (v / 1048576).toFixed(1).replace('.', ',');
            const tempo = sg => { sg = Math.max(0, Math.round(sg)); const mi = Math.floor(sg / 60), se = sg % 60; return mi ? `${mi} min ${String(se).padStart(2, '0')} s` : `${se} s`; };
            R._pubT = setInterval(async () => {
              let q; try { q = await R.api('/api/actualizacao/publicar/progresso'); } catch (e) { return; }
              if (q.erro) { clearInterval(R._pubT); pt.textContent = 'Falhou: ' + q.erro; pt.classList.add('erro'); barra.style.background = 'var(--perigo, #c0392b)'; return; }
              if (!q.partes) return;
              const f = q.total ? q.enviados / q.total : 0, vel = q.segundos > 0 ? q.enviados / q.segundos : 0, falta = vel > 0 ? (q.total - q.enviados) / vel : 0;
              barra.style.width = (62 + 37 * f).toFixed(1) + '%';
              pt.textContent = `A enviar para a nuvem: parte ${q.feitas} de ${q.partes} · ${mb(q.enviados)} de ${mb(q.total)} MB (${Math.round(100 * f)}%)` + (vel > 0 && q.enviados < q.total ? ` · ${mb(vel)} MB/s · faltam cerca de ${tempo(falta)}` : '') + ` · decorridos ${tempo(q.segundos)}`;
            }, 900);
          };
          x.onload = () => { clearInterval(R._pubT); if (x.status >= 200 && x.status < 300) { barra.style.width = '100%'; pt.textContent = 'Publicada.'; ok2(); } else { pt.classList.add('erro'); barra.style.background = 'var(--perigo, #c0392b)'; let er = 'Erro ' + x.status; try { er = JSON.parse(x.responseText).erro || er; } catch (e) { } pt.textContent = 'Falhou: ' + er; mal(new Error(er)); } };
          x.onerror = () => { clearInterval(R._pubT); mal(new Error('A ligação ao programa caiu a meio do envio. Verifique se o SGRH-Marávia continua aberto (janela ou ícone junto ao relógio), aguarde uns segundos e carregue em «Publicar» outra vez. Se o problema se repetir, aproxime-se do roteador ou desligue momentaneamente o antivírus enquanto o programa novo sobe.')); };
          x.send(fd);
        });
        R.aviso('Versão ' + d.versao + ' publicada.', 'ok'); ok = true;
      }
    }]
  });
  return ok;
};

/* 2.8 – Painel: enquanto os dados chegam, progresso em vez de «Ainda não existem funcionários» */
R.envolverRota('/painel', el => R.avisoAReceber && R.avisoAReceber(el));

/* 2.8 – Outro computador: cópia do programa já ligada (qualquer utilizador) e código de ligação (Administradores) */
R.envolverRota('/sincronizacao', function (el) {
  if (window.SGRH_WEB) return;
  const c = document.createElement('div'); c.className = 'cartao';
  c.innerHTML = `<h3>${R.ic('monitor', 'p')} Usar o SGRH noutro computador</h3>
    <p class="mudo" style="margin-top:0">Guarde uma cópia do programa já ligada à nuvem da Repartição (numa pen ou numa pasta partilhada). No outro computador basta abri-la e entrar com o utilizador e a palavra-passe: os dados chegam sozinhos. A partir da 2.9, o próprio ficheiro do programa deste computador já leva a ligação, por isso também pode copiá-lo directamente. A cópia não leva dados nem a chave.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn prim" href="/api/pacote-instalacao">${R.ic('package', 'p')} Guardar uma Cópia do Programa</a>${R.pode('admin') ? `<button class="btn" id="oc-cod">${R.ic('key-round', 'p')} Código de Ligação</button>` : ''}<button class="btn" id="oc-testar">${R.ic('refresh-ccw-dot', 'p')} Testar a Ligação</button></div><div id="oc-res" style="margin-top:8px"></div>`;
  const ref = el.querySelector('.cartao'); ref ? ref.after(c) : el.appendChild(c);
  const bc = c.querySelector('#oc-cod'); if (bc) bc.onclick = async () => { let r; try { r = await R.api('/api/ligacao/codigo'); } catch (e) { return R.erro(e); } R.modal({ titulo: 'Código de Ligação', largura: 'estreito', corpo: `<p style="margin-top:0">Para um computador com uma cópia do programa sem ligação: no ecrã de entrada cole este código no campo «Código de ligação» (ou abra lá o ficheiro .txt) e entre com a conta. Para o enviar por WhatsApp ou e-mail, mande o ficheiro .txt e não o texto colado. Não o publique: dá acesso à nuvem da Repartição (os dados continuam a precisar de uma conta).</p><textarea readonly rows="4" style="width:100%;font-family:monospace;font-size:12px">${R.esc(r.codigo)}</textarea>`, botoes: [{ l: 'Copiar', cls: 'prim', acc: async () => { let ok = false; try { await navigator.clipboard.writeText(r.codigo); ok = true; } catch (e) { } if (!ok) { const ta = document.querySelector('.modal textarea'); if (ta) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (e) { } } } R.aviso(ok ? 'Código copiado. Cole-o completo; para o enviar, prefira o ficheiro .txt.' : 'Não foi possível copiar: seleccione o texto todo e use Ctrl+C.', ok ? 'ok' : 'aviso'); return false; } }, { l: 'Guardar como Ficheiro', acc: () => { R.baixar('Codigo de Ligacao SGRH.txt', 'Código de ligação do SGRH-Marávia (não publicar)\r\n\r\n' + r.codigo + '\r\n', 'text/plain;charset=utf-8'); return false; } }, { l: 'Fechar', v: null }] }); };
  c.querySelector('#oc-testar').onclick = async () => { const o = c.querySelector('#oc-res'); o.innerHTML = `<div class="caixa-info">${R.ic('loader', 'p roda')} A testar…</div>`; try { await R.api('/api/sync/agora', { method: 'POST' }); setTimeout(async () => { const e = await R.api('/api/sync/estado'); o.innerHTML = e.ultimoErro ? `<div class="caixa-info aviso">${R.esc(e.ultimoErro)}</div>` : `<div class="caixa-info">${R.ic('circle-check', 'p')} A ligação à nuvem funciona.</div>`; }, 6000); } catch (er) { o.innerHTML = `<div class="caixa-info aviso">${R.esc(er.message)}</div>`; } };
});

/* 2.9 – documentos: receber agora ou mais tarde (poupar megabytes) */
R.envolverRota('/sincronizacao', async function (el) {
  if (window.SGRH_WEB) return;
  let e; try { e = await R.api('/api/sync/estado'); } catch (er) { return; }
  if (!e.configurada || !el.isConnected) return;
  const c = document.createElement('div'); c.className = 'cartao'; c.style.marginTop = '14px';
  const desenhar = ad => { c.innerHTML = `<h3>${R.ic('download', 'p')} Documentos (Fotos e Digitalizações)</h3><p class="mudo" style="margin-top:0">${ad ? 'Os documentos estão a ficar na nuvem para poupar megabytes: os dados (funcionários, contas, movimentos) chegam sempre; os documentos chegam quando pedir.' : 'Os documentos chegam com a sincronização. Com Internet móvel cara, pode deixá-los na nuvem e recebê-los mais tarde.'}</p><button class="btn ${ad ? 'prim' : ''}" id="doc-ad">${ad ? 'Receber os Documentos Agora' : 'Receber os Documentos Mais Tarde'}</button>`; c.querySelector('#doc-ad').onclick = async () => { try { await R.api('/api/sync/documentos', { method: 'POST', corpo: { adiar: !ad } }); R.aviso(ad ? 'A receber os documentos em segundo plano.' : 'Os documentos passam a ficar na nuvem até pedir.', 'ok'); desenhar(!ad); } catch (er) { R.erro(er); } }; };
  desenhar(!!e.documentosAdiados);
  el.appendChild(c);
});

/* 2.10 – Versão Web (GitHub Pages): o Administrador máximo prepara a pasta do site */
R.envolverRota('/sincronizacao', async function (el) {
  if (window.SGRH_WEB || !R.ehMaximo()) return;
  let e; try { e = await R.api('/api/sync/estado'); } catch (er) { return; }
  if (!e.configurada || !el.isConnected) return;
  const c = document.createElement('div'); c.className = 'cartao'; c.style.marginTop = '14px';
  c.innerHTML = `<h3>${R.ic('globe', 'p')} Versão Web (Endereço na Internet)</h3>
    <p class="mudo" style="margin-top:0">Prepara a pasta do site do SGRH para publicar gratuitamente no GitHub Pages (<b>https://albertoadelia.github.io/sgrh-maravia/</b>). A pasta não leva dados: os dados continuam cifrados na nuvem e só são decifrados no navegador de quem entra com o utilizador e a palavra-passe. Cada conta ganha acesso quando entra (ou muda a palavra-passe) neste programa.</p>
    <p class="mudo">A versão Web abre no navegador com os limites dos perfis aplicados pelo motor (o mesmo formato de colecções e permissões do programa). As contas ganham acesso quando entram ou mudam a palavra-passe neste programa.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn prim" href="/api/versao-web">${R.ic('download', 'p')} Preparar a Pasta do Site (.zip)</a><button class="btn" id="vw-como">${R.ic('circle-help', 'p')} Como Publicar</button></div>`;
  c.querySelector('#vw-como').onclick = () => R.modal({ titulo: 'Publicar a Versão Web no GitHub Pages', largura: 'medio', corpo: `<ol style="line-height:1.6"><li>Carregue em «Preparar a Pasta do Site» e extraia o .zip para uma pasta; mude o nome dessa pasta para <b>docs</b>.</li><li>No GitHub, abra o repositório <b>albertoadelia/sgrh-maravia</b> › pasta <b>docs</b> › «Add file › Upload files» e arraste <b>todo o conteúdo</b> da pasta docs nova (substitui os ficheiros antigos); carregue em «Commit changes».</li><li>Só da primeira vez: Settings › Pages › «Deploy from a branch», ramo <b>main</b>, pasta <b>/docs</b>.</li><li>Em 1 a 2 minutos a versão nova abre em <b>https://albertoadelia.github.io/sgrh-maravia/</b> (Ctrl+F5 se ainda aparecer a anterior).</li><li>O código-fonte não vai para o repositório: só o conteúdo do .zip.</li></ol><p class="mudo">Actualize também o código do serviço da nuvem (Sincronização › Código do Script) para que as contas novas entrem sem republicar a pasta.</p>`, botoes: [{ l: 'Partilhar Ligação', acc: () => { R.partilhar('SGRH-Marávia – Versão Web', 'Versão Web do SGRH-Marávia (SDEJT de Marávia)', 'https://albertoadelia.github.io/sgrh-maravia/'); return false; } }, { l: 'Fechar', v: null }] }); // 2.14.5 (auditoria E): partilha só da ligação pública
  el.appendChild(c);
});

/* 2.8 – caixa «seleccionar todos» no cabeçalho de qualquer tabela com caixas de selecção */
(function () {
  const preparar = () => {
    document.querySelectorAll('table').forEach(t => {
      const c1 = t.querySelector('tbody input[type="checkbox"][data-sel]'); if (!c1) return;
      const td = c1.closest('td'); if (!td) return; const idx = Array.from(td.parentNode.children).indexOf(td);
      const th = t.querySelectorAll('thead th')[idx]; if (!th || th.querySelector('.sel-todos')) return;
      th.innerHTML = '<input type="checkbox" class="sel-todos" title="Seleccionar ou limpar todos os desta página">';
      const cx = th.querySelector('input');
      cx.addEventListener('click', e => e.stopPropagation());
      cx.onchange = () => t.querySelectorAll('tbody input[type="checkbox"][data-sel]').forEach(c => { if (c.checked !== cx.checked) { c.checked = cx.checked; c.dispatchEvent(new Event('change', { bubbles: true })); } });
    });
  };
  new MutationObserver(() => { clearTimeout(R._selT); R._selT = setTimeout(preparar, 60); }).observe(document.body, { childList: true, subtree: true });
})();

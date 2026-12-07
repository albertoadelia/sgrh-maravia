/* SGRH-Marávia 2.0 – arranque, entrada, configuração inicial e perfil do utilizador */
'use strict';

R.arteEntrada = () => {
  const inst = (R.estadoServidor && R.estadoServidor.instituicao) || R.CFG_PADRAO.instituicao;
  return `<div class="entrada-arte"><div><img src="emblema.png" alt="Emblema da República de Moçambique"><h1>SGRH-Marávia</h1>
   <p>Sistema de Gestão de Recursos Humanos do ${R.esc(R.titulo(inst.servico || 'Serviço Distrital de Educação, Juventude e Tecnologia'))} – ${R.esc(R.titulo((inst.governo || '').replace('GOVERNO DO ', '')))}.</p>
   <ul><li>${R.ic('users')} Cadastro, carreira e processo individual</li><li>${R.ic('star')} Avaliação do desempenho (SAD 2026)</li><li>${R.ic('trending-up')} Progressões e promoções (SCR 2025)</li><li>${R.ic('map')} Mapa do distrito por posto administrativo</li><li>${R.ic('lock')} Dados protegidos e cópias cifradas</li></ul></div>
   <small style="color:rgba(255,255,255,.85);position:relative;z-index:1">República de Moçambique · Província de Tete · v${R.versao}<br>Desenvolvido por Alberto Adélia Manhice</small></div>`;
};

R.mostrarEntrada = function (msg) {
  R.$('#app').classList.add('oculto');
  const e = R.$('#ecra-entrada'); e.classList.remove('oculto');
  // 2.14.7 – Login com Google: bilhete de identidade confirmada (?google=…), associação concluída
  // (?google=associada) e o botão só aparece quando o servidor tem o login configurado
  let avisoGoogle = '', bilhete = '';
  const qs = new URLSearchParams(location.search);
  if (qs.get('google') === 'associada') avisoGoogle = 'Conta Google associada com sucesso. Pode usar «Entrar com Google» para confirmar a identidade.';
  else if (qs.get('google')) { bilhete = qs.get('google'); }
  if (avisoGoogle) { try { history.replaceState(null, '', location.pathname); } catch (er) { } }
  e.innerHTML = `${R.arteEntrada()}<div class="entrada-form"><form class="cartao-entrada" id="f-entrar"><h2>Entrar</h2><p class="mudo" style="margin-top:0">Use as suas credenciais do SGRH.</p>
   ${msg ? `<div class="caixa-info aviso">${R.esc(msg)}</div>` : ''}
   ${avisoGoogle ? `<div class="caixa-info ok">${R.esc(avisoGoogle)}</div>` : ''}
   <div id="e-web-aviso"></div>
   <div id="g-aviso"></div>
   ${R.estadoServidor && R.estadoServidor.https === false && location.hostname !== '127.0.0.1' && location.hostname !== 'localhost' ? '<div class="caixa-info perigo">Ligação sem cifra. Use o endereço https:// indicado pelo Administrador.</div>' : ''}
   <div class="form"><div class="campo w6"><label>Utilizador</label><input id="e-u" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" required></div><div class="campo w6"><label>Palavra-passe</label><input id="e-s" type="password" autocomplete="current-password" enterkeyhint="go" required></div></div>
   <button class="btn prim" style="width:100%;justify-content:center;margin-top:18px;padding:11px">${R.ic('log-out')} Entrar</button>
   <button type="button" class="btn" id="e-google" style="width:100%;justify-content:center;margin-top:10px;padding:11px;display:none">${R.ic('shield-check', 'p')} Entrar com Google</button>
   <div class="rodape" id="e-google-nota" style="display:none">O Google confirma a sua identidade; a <b>palavra-passe local</b> continua a ser necessária para abrir os dados cifrados.</div>
   <div class="rodape">Esqueceu a palavra-passe? Peça ao Administrador do sistema para a redefinir.</div>
   ${(R.estadoServidor && R.estadoServidor.web && !R.ligacaoWebConfigurada()) ? '<div class="rodape" style="text-align:center"><a href="#" id="e-web-config"><b>Configurar a ligação ao Google (Apps Script)</b></a></div>' : ''}</form></div>`;
  // 2.14.8: na versão Web, a ligação à nuvem do Google configura-se aqui, sem mistério.
  // 2.14.8 (revisão): o link e o aviso SÓ aparecem quando a ligação ainda NÃO está configurada
  // neste navegador — quem já configurou (ou abre a pasta gerada pelo programa, que traz o
  // endereço embutido) já não vê nada disto no início da sessão.
  if (R.estadoServidor && R.estadoServidor.web) {
    const wk = R.$('#e-web-config');
    if (wk) wk.onclick = ev => { ev.preventDefault(); R.configurarGoogleWeb(); };
    const W = window.SGRH_WEB_INTERNO, box = R.$('#e-web-aviso');
    if (W && W.obterEnvelopes && box && !R.ligacaoWebConfigurada()) {
      W.obterEnvelopes(false).then(m => {
        if (R.ligacaoWebConfigurada()) return; // ficou configurado entretanto: nada a mostrar
        if (!Object.keys(m || {}).length) box.innerHTML = '<div class="caixa-info aviso">Este navegador ainda não sabe onde fica a nuvem do Google. Toque em <b>Configurar a ligação ao Google</b> em baixo e cole o URL da aplicação Web (…/exec).</div>';
      }).catch(() => { });
    }
  }
  R.$('#e-u').focus();
  // 2.14.7: botão «Entrar com Google» (só quando o servidor está configurado). 2.14.8: nunca na
  // versão Web — o motor não atende este pedido e um 401 aqui re-desenha a entrada em cadeia (loop).
  if (!window.SGRH_WEB && !(R.estadoServidor && R.estadoServidor.web)) {
    R.api('/api/google/config').then(g => {
      if (g && g.activo) { R.$('#e-google').style.display = 'flex'; R.$('#e-google-nota').style.display = 'block'; }
    }).catch(() => { });
  }
  const btnG = R.$('#e-google');
  if (btnG) btnG.onclick = () => { location.href = '/oauth/google/start'; };
  // 2.14.7: bilhete do Google → preenche o utilizador verificado e pede a palavra-passe local
  if (bilhete) {
    R.api('/api/google/bilhete?b=' + encodeURIComponent(bilhete)).then(b => {
      R.$('#e-u').value = b.utilizador || '';
      R.$('#g-aviso').innerHTML = `<div class="caixa-info ok">Conta Google verificada: <b>${R.esc(b.utilizador || '')}</b>. Introduza a sua <b>palavra-passe local</b> para abrir os dados cifrados.</div>`;
      R.$('#e-s').focus();
    }).catch(() => { R.$('#g-aviso').innerHTML = '<div class="caixa-info aviso">A confirmação com Google expirou. Entre com a sua palavra-passe.</div>'; try { history.replaceState(null, '', location.pathname); } catch (er) { } });
  }
  R.$('#f-entrar').onsubmit = async ev => {
    ev.preventDefault();
    try { const r = await R.api('/api/entrar', { method: 'POST', corpo: { utilizador: R.$('#e-u').value, senha: R.$('#e-s').value, google: bilhete } }); R.eu = r.eu; try { history.replaceState(null, '', location.pathname); } catch (er) { } try { const em = R.$('#e-emp'); if (em && em.checked) sessionStorage.setItem('sgrh-emprestado', '1'); else sessionStorage.removeItem('sgrh-emprestado'); } catch (e) { } await R.iniciarApp(); }
    catch (err) { R.aviso(err.message, 'erro'); R.$('#e-s').select(); }
  };
};

R.mostrarConfiguracaoInicial = async function (forcar) {
  if (!forcar) { try { const n = await R.api('/api/novo/estado'); if (n.embutida) return R.mostrarEntradaNovoComputador(); } catch (e) { } }
  const e = R.$('#ecra-entrada'); e.classList.remove('oculto');
  const i = R.CFG_PADRAO.instituicao;
  e.innerHTML = `${R.arteEntrada()}<div class="entrada-form"><form class="cartao-entrada largo" id="f-conf"><h2>Configuração inicial</h2><p class="mudo" style="margin-top:0">Crie a conta do Administrador e confirme os dados da instituição.</p>
   <fieldset><legend>Instituição (cabeçalho dos documentos)</legend><div class="form">
    <div class="campo w3"><label>Província</label><input id="i-prov" value="${R.esc(i.provincia)}"></div><div class="campo w3"><label>Governo distrital</label><input id="i-gov" value="${R.esc(i.governo)}"></div>
    <div class="campo w6"><label>Serviço</label><input id="i-serv" value="${R.esc(i.servico)}"></div><div class="campo w4"><label>Repartição</label><input id="i-rep" value="${R.esc(i.reparticao)}"></div><div class="campo w2"><label>Sigla</label><input id="i-sig" value="${R.esc(i.sigla)}"></div></div></fieldset>
   <fieldset><legend>Administrador do sistema</legend><div class="form"><div class="campo w6"><label>Nome completo</label><input id="a-nome" required value="Alberto Adélia Manhice"></div>
    <div class="campo w2"><label>Utilizador</label><input id="a-u" required value="admin" autocomplete="username"></div><div class="campo w2"><label>Palavra-passe (mín. 8)</label><input id="a-s" type="password" required autocomplete="new-password"></div><div class="campo w2"><label>Repetir palavra-passe</label><input id="a-s2" type="password" required autocomplete="new-password"></div></div></fieldset>
   <fieldset><legend>Dados iniciais (opcional)</legend><p class="mudo" style="margin-top:0">Por privacidade, o programa não traz dados pessoais. Pode carregar agora o ficheiro <b>base-inicial-RRH-2023.json</b> (fornecido à Repartição) ou, depois, restaurar uma cópia de segurança ou importar do Excel.</p><input type="file" id="a-base" accept=".json"></fieldset>
   <button class="btn prim" style="width:100%;justify-content:center;margin-top:6px;padding:11px">Concluir Configuração</button><div class="rodape" style="text-align:center">Os dados já existem noutro computador da Repartição? <a href="#" id="rec-outro"><b>Recuperar dados de outro computador</b></a></div></form></div>`;
  R.$('#rec-outro').onclick = ev => { ev.preventDefault(); R.recuperarDeOutroComputador(); };
  R.$('#f-conf').onsubmit = async ev => {
    ev.preventDefault();
    if (R.$('#a-s').value !== R.$('#a-s2').value) return R.aviso('As palavras-passe não coincidem.', 'erro');
    if (R.$('#a-s').value.length < 8) return R.aviso('A palavra-passe deve ter pelo menos 8 caracteres.', 'erro');
    const inst = Object.assign({}, i, { provincia: R.$('#i-prov').value, governo: R.$('#i-gov').value, servico: R.$('#i-serv').value, reparticao: R.$('#i-rep').value, sigla: R.$('#i-sig').value });
    try {
      R.$('#f-conf button.prim').disabled = true;
      await R.api('/api/configurar', { method: 'POST', corpo: { utilizador: R.$('#a-u').value, nome: R.$('#a-nome').value, senha: R.$('#a-s').value, instituicao: inst } });
      const r = await R.api('/api/entrar', { method: 'POST', corpo: { utilizador: R.$('#a-u').value, senha: R.$('#a-s').value } });
      R.eu = r.eu;
      await R.api('/api/configuracao', { method: 'POST', corpo: Object.assign({}, R.CFG_PADRAO, { instituicao: inst }) });
      const fb = R.$('#a-base').files[0];
      if (fb) { const j = JSON.parse(await fb.text()); const x = await R.api('/api/base-inicial', { method: 'POST', corpo: j }); R.aviso(x.novos + ' funcionários carregados.', 'ok'); }
      await R.iniciarApp();
      R.aviso('Sistema configurado. Bem-vindo!', 'ok');
    } catch (err) { R.erro(err); R.$('#f-conf button.prim').disabled = false; }
  };
};

R.fotoUtilizador = (u, tam = 36) => {
  const f = u && u.funcionarioId && R.porId('funcionarios', u.funcionarioId);
  const src = u && u.foto ? '/fotos-utilizadores/' + encodeURIComponent(u.foto) : (f && f.foto ? '/anexos/' + f.foto : '');
  return `<div class="av" style="width:${tam}px;height:${tam}px;font-size:${Math.round(tam / 2.6)}px">${src ? `<img src="${R.esc(src)}" alt="">` : R.iniciais(u ? (u.nome || u.utilizador) : '?')}</div>`;
};
R.desenharUtilizador = function () {
  const eu = R.eu || {};
  R.$('#utilizador').innerHTML = `<div style="text-align:right;line-height:1.25"><b>${R.esc(eu.nome || eu.utilizador)}</b><br><small>${R.esc(eu.cargo || eu.perfil)}</small></div>${R.fotoUtilizador(eu)}`;
};

R.meuPerfil = async function () {
  const eu = R.eu || {};
  const fAss = eu.funcionarioId && R.porId('funcionarios', eu.funcionarioId);
  const r = await R.modal({
    titulo: 'O meu perfil', largura: 'largo',
    corpo: `<div style="display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap"><div style="text-align:center">${R.fotoUtilizador(eu, 128)}<br><label class="btn peq" style="margin-top:10px;cursor:pointer">${R.ic('camera', 'p')} Mudar fotografia<input type="file" id="pf-foto" accept="image/*" style="display:none"></label></div>
      <div style="flex:1;min-width:320px"><div class="form" id="pf-form">${R.form([{ k: 'nome', l: 'Nome completo', w: 6 }, { k: 'cargo', l: 'Cargo ou Função', t: 'datalist', op: R.CARGOS_UTILIZADOR, w: 3 }, { k: 'telefone', l: 'Telefone', w: 3 }, { k: 'email', l: 'Correio electrónico (para notificações)', t: 'email', w: 6 }], eu).replace(/^<div class="form">|<\/div>$/g, '')}
       <div class="campo w6"><label>Sou funcionário do SDEJT (associar à minha ficha)</label><div style="display:flex;gap:6px"><input readonly id="pf-func" value="${R.esc(fAss ? fAss.nome : '')}" placeholder="Nenhuma ficha associada"><button type="button" class="btn" id="pf-esc">Escolher</button><button type="button" class="btn" id="pf-lim">Limpar</button></div><span class="ajuda">Se associar a sua ficha, a fotografia da ficha é usada quando não carregar uma própria.</span></div></div>
      <p class="mudo">Utilizador: <b>${R.esc(eu.utilizador)}</b> · Perfil: <b>${R.esc(eu.perfil)}</b> · Último acesso: ${R.fdh(eu.ultimoAcesso)}</p>
      <div class="campo w6" id="pf-google"><label>Conta Google (2.14.7)</label><div style="display:flex;gap:8px;align-items:center"><span id="pf-g-estado" class="mudo">…</span><button type="button" class="btn peq" id="pf-g-associar">Associar</button><button type="button" class="btn peq perigo" id="pf-g-remover" style="display:none">Remover associação</button></div><span class="ajuda">O Google confirma a sua identidade ao entrar; a palavra-passe local continua a abrir os dados. A associação exige a sua palavra-passe.</span></div>
      <div class="accoes"><button class="btn" id="pf-tema">${R.ic('palette', 'p')} Tema de Cores</button><button class="btn" id="pf-senha">${R.ic('key-round', 'p')} Alterar Palavra-passe</button></div></div></div>`,
    aoAbrir: (m) => {
      let fid = eu.funcionarioId || '';
      m.querySelector('#pf-esc').onclick = async () => { const id = await R.escolherFuncionario(); if (id) { fid = id; m.querySelector('#pf-func').value = R.porId('funcionarios', id).nome; } };
      m.querySelector('#pf-lim').onclick = () => { fid = ''; m.querySelector('#pf-func').value = ''; };
      m._fid = () => fid;
      m.querySelector('#pf-tema').onclick = () => R.escolherTema();
      m.querySelector('#pf-senha').onclick = () => R.mudarSenha();
      // 2.14.7 – estado da conta Google no perfil
      if (!window.SGRH_WEB) {
        const estado = m.querySelector('#pf-g-estado'), bA = m.querySelector('#pf-g-associar'), bR = m.querySelector('#pf-g-remover');
        const pedirPalavraPasse = (titulo) => new Promise(res => {
          R.modal({ titulo, largura: 'estreito', corpo: R.form([{ k: 'pp', l: 'Palavra-passe local', t: 'password', req: true, w: 6 }], {}), botoes: [{ l: 'Cancelar', v: null }, { l: 'Confirmar', cls: 'prim', acc: async mm => { if (!R.validarForm(mm)) return false; return R.lerForm(mm).pp; } }] }).then(res);
        });
        R.api('/api/google/config').catch(() => null).then(g => {
          if (!g || !g.activo) { estado.textContent = 'O login com Google não está configurado neste servidor.'; bA.style.display = 'none'; bR.style.display = 'none'; return; }
          if (eu.googleAssociada) { estado.innerHTML = 'Associada ✓'; bA.style.display = 'none'; bR.style.display = 'inline-flex'; }
          else { estado.textContent = 'Não associada'; bA.style.display = 'inline-flex'; bR.style.display = 'none'; }
        });
        bA.onclick = async () => {
          const pp = await pedirPalavraPasse('Associar conta Google');
          if (!pp) return;
          try { const r = await R.api('/api/google/associar', { method: 'POST', corpo: { palavraPasse: pp } }); if (r && r.url) location.href = r.url; }
          catch (err) { R.aviso(err.message, 'erro'); }
        };
        bR.onclick = async () => {
          const pp = await pedirPalavraPasse('Remover conta Google');
          if (!pp) return;
          try { await R.api('/api/google/desassociar', { method: 'POST', corpo: { palavraPasse: pp } }); R.aviso('Associação à conta Google removida.', 'ok'); estado.textContent = 'Não associada'; bR.style.display = 'none'; }
          catch (err) { R.aviso(err.message, 'erro'); }
        };
      } else { m.querySelector('#pf-google').style.display = 'none'; }
      m.querySelector('#pf-foto').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try { const img = await R.redimensionarImagem(f, 512); const d = await R.enviarFicheiro('/api/eu/foto', { ficheiro: img }); R.eu.foto = d.foto; R.desenharUtilizador(); m.querySelector('.av').outerHTML = R.fotoUtilizador(R.eu, 128); R.aviso('Fotografia actualizada.', 'ok'); }
        catch (err) { R.erro(err); }
      };
    },
    botoes: [{ l: 'Fechar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { const d = R.lerForm(m.querySelector('#pf-form')); d.funcionarioId = m._fid(); const u = await R.api('/api/eu', { method: 'POST', corpo: d }); Object.assign(R.eu, u); R.desenharUtilizador(); R.aviso('Perfil actualizado.', 'ok'); } }]
  });
  return r;
};

R.iniciarApp = async function () {
  await R.carregarTudo();
  setTimeout(() => R.depoisDeEntrar && R.depoisDeEntrar(), 500);
  R.$('#ecra-entrada').classList.add('oculto');
  R.$('#app').classList.remove('oculto');
  if (R.eu && R.eu.tema) R.aplicarTema(R.eu.tema);
  R.desenharMenu();
  R.desenharUtilizador();
  // 2.14.3 (103): no telemóvel, navegação rápida em baixo (Painel, Funcionários, Mensagens, Menu)
  // e a marca «Instalar» visível na versão Web.
  if (R.eTelemovel && R.eTelemovel()) {
    document.body.classList.add('tem-nav-baixo');
    if (!document.querySelector('.nav-baixo')) {
      const nav = document.createElement('nav'); nav.className = 'nav-baixo';
      nav.innerHTML = [
        ['#/painel', 'layout-dashboard', 'Painel'],
        ['#/funcionarios', 'users', 'Funcionários'],
        ['#/mensagens', 'message-circle', 'Mensagens'],
        ['MENU', 'menu', 'Menu'],
      ].map(([h, ic, t]) => h === 'MENU' ? `<button type="button" data-menu>${R.ic(ic, 'p')}<span>${t}</span></button>` : `<a href="${h}" data-r="${h}">${R.ic(ic, 'p')}<span>${t}</span></a>`).join('');
      document.body.appendChild(nav); R.iconizar(nav);
      nav.querySelector('[data-menu]').onclick = () => { const b = document.querySelector('#btn-menu'); if (b) b.click(); else document.body.classList.toggle('menu-aberto'); };
      const activar = () => nav.querySelectorAll('[data-r]').forEach(a => a.classList.toggle('activo', location.hash.startsWith(a.dataset.r)));
      window.addEventListener('hashchange', activar); activar();
    }
  }
  if (window.SGRH_WEB && !((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone)) {
    const acc = document.querySelector('.cab-app .accoes') || document.querySelector('#cabeca');
    if (acc && !acc.querySelector('#btn-instalar')) {
      const b = document.createElement('button'); b.className = 'btn'; b.id = 'btn-instalar';
      b.innerHTML = R.ic('smartphone', 'p') + '<span> Instalar</span>';
      b.onclick = () => R.instalarAplicacao && R.instalarAplicacao();
      acc.appendChild(b);
    }
  }
  R.$('#utilizador').onclick = async () => {
    /* 2.14.3 (101): o painel do utilizador fica arrumado. 2.14.8 (revisão): fica com as DUAS
       entradas que a Repartição pediu — «O Meu Perfil» (dados, fotografia, Google, senha) e
       «Preferências» (aparência, sons, acessibilidade, página inicial, novidades, visita) — mais
       Bloquear e a SAÍDA adaptada à plataforma. */
    const web = !!window.SGRH_WEB;
    const tele = R.eTelemovel && R.eTelemovel();
    const r = await R.modal({
      titulo: 'Sessão', largura: 'estreito', fecharFora: true,
      corpo: `<div style="display:flex;gap:14px;align-items:center">${R.fotoUtilizador(R.eu, 64)}<div><b>${R.esc(R.eu.nome || '')}</b><br><small>${R.esc(R.eu.utilizador)} · ${R.esc(R.eu.perfil)}</small></div></div>`,
      botoes: [
        { l: '👤 O Meu Perfil', cls: 'prim', v: 'perfil' },
        { l: '⚙️ Preferências', v: 'prefs' },
        { l: '🔒 Bloquear' + (tele ? '' : ' (Ctrl+L)'), v: 'bloquear' },
        web || tele
          ? { l: '🚪 Terminar Sessão', v: 'sair', nota: web || tele ? 'Na versão Web o perfil sai deste navegador; os dados ficam cifrados na nuvem da Repartição.' : '' }
          : { l: '↩ Trocar de Utilizador', v: 'sair' },
        !web && !tele ? { l: '🔌 Desligar Este Computador', v: 'desligar' } : null,
        (!web && (R.pode('admin') || !(R.estadoServidor || {}).modoRede)) ? { l: '⏻ Encerrar o Programa', cls: 'perigo', v: 'encerrar' } : null
      ].filter(Boolean)
    });
    if (r === 'prefs') {
      const p2 = await R.modal({
        titulo: 'Preferências', largura: 'estreito', fecharFora: true,
        corpo: `<p class="mudo" style="margin-top:0">Aparência e funcionamento do programa, guardado na sua conta (segue com você na Web e no telemóvel). Os seus dados e a palavra-passe ficam em «O Meu Perfil».</p>`,
        botoes: [
          { l: '🎨 Tema e Cores', v: 'tema' },
          { l: '🔔 Sons dos Avisos', v: 'sons' },
          { l: '🔠 Leitura e Acessibilidade (letra e animações)', v: 'acess' },
          { l: '🏠 Página Inicial', v: 'inicio' },
          { l: '✨ O Que Há de Novo', v: 'novidades' },
          { l: '🧭 Visita Guiada', v: 'visita' },
          { l: 'Fechar', v: null }
        ]
      });
      if (p2 === 'tema') R.escolherTema && R.escolherTema();
      if (p2 === 'sons') R.escolherSom && R.escolherSom(); // 2.14.3 (101): sons com «Experimentar», volume e escolha por tipo
      if (p2 === 'acess') R.opcoesAcessibilidade();
      if (p2 === 'inicio') R.escolherPaginaInicial && R.escolherPaginaInicial();
      if (p2 === 'novidades') R.mostrarNovidades();
      if (p2 === 'visita') R.visitaGuiada();
      return;
    }
    if (r === 'perfil') R.meuPerfil();
    if (r === 'bloquear') R.bloquear('Bloqueada pelo utilizador');
    if (r === 'novidades') R.mostrarNovidades();
    if (r === 'acess') R.opcoesAcessibilidade();
    if (r === 'sair') {
      let emp = false; try { emp = sessionStorage.getItem('sgrh-emprestado') === '1'; } catch (e) { }
      if (emp && await R.confirmar('Este computador não é seu. Quer enviar o que falta e apagar daqui os dados (acesso temporário)?', 'Computador emprestado', 'perigo', 'Sim, desligar')) return R.desligarComputador();
      if (web && !(await R.confirmar('Terminar a sessão neste navegador? Os seus dados ficam cifrados na nuvem da Repartição e continuam aqui quando voltar a entrar.', 'Terminar Sessão'))) return;
      await R.api('/api/sair', { method: 'POST' }); R.eu = null; R.mostrarEntrada();
    }
    if (r === 'desligar') R.desligarComputador && R.desligarComputador();
    if (r === 'visita') R.visitaGuiada();
    if (r === 'encerrar') { if (await R.confirmar('Encerrar o SGRH-Marávia? Os dados já estão gravados.')) { await R.api('/api/encerrar', { method: 'POST' }).catch(() => { }); document.body.innerHTML = '<div class="arranque"><h2>O SGRH-Marávia foi encerrado.</h2><p>Pode fechar esta janela.</p></div>'; setTimeout(() => window.close(), 800); } }
  };
  // 2.11 – um clique esconde ou mostra o menu; no telemóvel o menu abre como gaveta por cima da página
  const telemovel = () => window.matchMedia && matchMedia('(max-width:760px)').matches;
  const app = R.$('#app'), bm = R.$('#btn-menu');
  try { if (localStorage.getItem('sgrh-menu-recolhido') === '1') app.classList.add('recolhido'); } catch (e) { }
  const alternarMenu = () => {
    if (telemovel()) app.classList.toggle('menu-aberto');
    else { app.classList.toggle('recolhido'); try { localStorage.setItem('sgrh-menu-recolhido', app.classList.contains('recolhido') ? '1' : '0'); } catch (e) { } }
    bm.setAttribute('aria-expanded', telemovel() ? String(app.classList.contains('menu-aberto')) : String(!app.classList.contains('recolhido')));
  };
  bm.onclick = alternarMenu;
  R.$('#veu-lateral').onclick = () => app.classList.remove('menu-aberto');
  if (!R._menuTeclas) { R._menuTeclas = true; document.addEventListener('keydown', e => { if (e.ctrlKey && !e.shiftKey && !e.altKey && (e.key === 'b' || e.key === 'B') && R.eu) { e.preventDefault(); alternarMenu(); } if (e.key === 'Escape') app.classList.remove('menu-aberto'); }); }
  R.$('#menu').addEventListener('click', e => { if (e.target.closest('a[href]') && telemovel()) app.classList.remove('menu-aberto'); });
  R.$('#btn-tema').onclick = () => R.escolherTema();
  R.$('#btn-bloquear').onclick = () => R.bloquear('Bloqueada pelo utilizador');
  R._ultimaActividade = Date.now();
  R.iniciarIndicadorSync && R.iniciarIndicadorSync();
  R.$('#btn-comandos').onclick = () => R.paletaComandos();
  R.$('#btn-alertas').onclick = () => R.janelaAlertas();
  R.$('#btn-aniversarios').onclick = () => R.janelaAniversarios();
  R.$('#btn-provavida').onclick = () => R.irPara('#/prova-vida');
  R.$('#btn-mensagens').onclick = () => R.irPara('#/mensagens');
  if (!R._ligado) { R.ligarPesquisa(); window.addEventListener('hashchange', R.encaminhar); R._ligado = true; }
  R.actualizarAlertas();
  if (!location.hash) location.hash = '#/painel'; else R.encaminhar();
  setTimeout(() => R.posEntrada && R.posEntrada(), 500);
};

(async function () {
  try {
    const st = R.estadoServidor = await R.api('/api/estado');
    if (st.temaPadrao && !localStorage.getItem('sgrh-tema')) R.aplicarTema(st.temaPadrao);
    R.$('#arranque').classList.add('oculto');
    if (!st.configurado) return R.mostrarEntradaNovoComputador();
    if (!st.eu) return R.mostrarEntrada();
    R.eu = st.eu;
    if (st.bloqueada) { R._aoDesbloquear = () => R.iniciarApp(); return R.mostrarBloqueio('Sessão bloqueada'); }
    await R.iniciarApp();
  } catch (e) {
    // 2.14.8: o ecrã de erro passa a explicar a causa provável e oferece «Tentar de novo»
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    const dica = local
      ? 'Verifique se o programa SGRH-Marávia está a correr neste computador (abra o SGRH-Marávia.exe) e volte a abrir esta página.'
      : 'Este endereço não conseguiu falar com o motor do SGRH. Se publicou a pasta do site, confirme que colocou TODOS os ficheiros do .zip no alojamento (incluindo js/servidor-navegador.js e config-web.js, se existir).';
    R.$('#arranque').innerHTML = `<h2>Não foi possível iniciar</h2><p>${R.esc(e.message)}</p><p class="mudo" style="max-width:560px;margin:6px auto 0">${dica}</p><p style="margin-top:16px"><button class="btn prim" id="arr-retry">Tentar de novo</button></p>`;
    const rb = R.$('#arr-retry'); if (rb) rb.onclick = () => location.reload();
  }
})();

/* 2.14.8 (revisão): a ligação à nuvem já está configurada neste navegador? Verdadeiro quando há
   um endereço guardado (Configurar a ligação ao Google) OU quando a pasta veio do programa com o
   endereço embutido (config-web.js). Só com falso é que o ecrã de entrada mostra o link e o aviso. */
R.ligacaoWebConfigurada = function () {
  try { if (/^https:\/\//i.test(String(localStorage.getItem('sgrh-web-servico') || '').trim())) return true; } catch (e) { }
  const W = window.SGRH_WEB_INTERNO;
  if (W && W.urlServico) { try { if (/^https:\/\//i.test(W.urlServico() || '')) return true; } catch (e) { } }
  return !!(window.SGRH_WEB && window.SGRH_WEB.s); // pasta gerada pelo programa: endereço cifrado embutido
};

/* 2.14.8 – Configurar a ligação ao Google (versão Web): cola o URL da aplicação Web do script
   (termina em /exec). Fica guardado neste navegador; as contas com acesso vêm da nuvem. */
R.configurarGoogleWeb = function () {
  const W = window.SGRH_WEB_INTERNO || null;
  const actual = (W && W.urlServico) ? W.urlServico() : '';
  const v = document.createElement('div');
  v.className = 'fundo-modal'; v.style.zIndex = 3000;
  v.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="Ligar à nuvem do Google" style="width:min(620px,94vw)">
    <h3>${R.ic('cloud')} Ligar à nuvem do Google (Apps Script)</h3>
    <p class="mudo" style="margin-top:4px">Cole aqui o <b>URL da aplicação Web</b> do script do SGRH — termina em <code>/exec</code>. Onde está: <b>script.google.com</b> › abra o projecto «SGRH-Sincronização» › <b>Implementar</b> › <b>Gerir implementações</b> › copie o «URL da aplicação Web». Precisa de Internet só neste passo.</p>
    <div class="campo"><label for="cfg-g-url">URL da aplicação Web</label><input id="cfg-g-url" spellcheck="false" autocomplete="off" style="font-family:monospace;font-size:12px" placeholder="https://script.google.com/macros/s/…/exec" value="${R.esc(actual || '')}"></div>
    <div id="cfg-g-res"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap">
      <button class="btn" id="cfg-g-fechar">Fechar</button>
      <button class="btn" id="cfg-g-testar">Testar e guardar</button>
      <button class="btn prim" id="cfg-g-guardar">Guardar</button>
    </div></div>`;
  document.body.appendChild(v);
  const fechar = () => v.remove();
  v.onclick = ev => { if (ev.target === v) fechar(); };
  R.$('#cfg-g-fechar').onclick = fechar;
  const guardar = () => {
    const u = (R.$('#cfg-g-url').value || '').trim();
    if (!/^https:\/\/(script\.google\.com|script\.googleusercontent\.com)\//i.test(u)) { R.$('#cfg-g-res').innerHTML = '<div class="caixa-info perigo">Este URL não parece do Google Apps Script. Deve começar por <b>https://script.google.com/</b> e terminar em <b>/exec</b>.</div>'; return false; }
    try { localStorage.setItem('sgrh-web-servico', u); localStorage.removeItem('sgrh-web-acesso'); } catch (e) { }
    return true;
  };
  R.$('#cfg-g-guardar').onclick = () => { if (guardar()) { fechar(); R.aviso('Ligação ao Google guardada neste navegador. Já pode entrar.', 'ok'); } };
  R.$('#cfg-g-testar').onclick = async () => {
    if (!guardar()) return;
    const r = R.$('#cfg-g-res');
    r.innerHTML = '<div class="caixa-info">A falar com o Google…</div>';
    try {
      const m = (W && W.obterEnvelopes) ? await W.obterEnvelopes(true) : null;
      const n = Object.keys(m || {}).length;
      if (n) { r.innerHTML = `<div class="caixa-info ok">Ligação ao Google <b>OK</b>. Contas com acesso recebidas da nuvem: <b>${n}</b>. Feche e entre com o seu utilizador e palavra-passe.</div>`; return; }
      // a nuvem respondeu mas sem contas: distingue script antigo de pasta nunca preparada
      const u = (R.$('#cfg-g-url').value || '').trim();
      const rr = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accao: 'acesso_web' }) });
      const o = await rr.json().catch(() => null);
      if (!o || o.ok === false) throw new Error((o && o.erro) || 'a nuvem não reconheceu o pedido (script antigo?)');
      r.innerHTML = '<div class="caixa-info aviso">O Google respondeu, mas não há contas com acesso publicadas. No programa do computador, entre como Administrador: <b>Sincronização › Versão Web › «Preparar a Pasta do Site»</b> — é isso que publica as contas para a nuvem.</div>';
    } catch (e) {
      r.innerHTML = `<div class="caixa-info perigo">O URL não respondeu: ${R.esc(e.message)}. Confirme que copiou o «URL da aplicação Web» (…/exec) e que publicou a versão nova no Google («Nova versão» › Implementar).</div>`;
    }
  };
};

/* 2.8 – Computador novo: basta a conta. O programa traz tudo da nuvem, com barra de progresso, velocidade e
   tempo previsto, e retoma se a transferência parar a meio. A «Configuração Inicial» só aparece se for pedida. */
R.mostrarEntradaNovoComputador = async function () {
  let emb = false; try { emb = (await R.api('/api/novo/estado')).embutida; } catch (e) { }
  const e = R.$('#ecra-entrada'); e.classList.remove('oculto');
  e.innerHTML = `${R.arteEntrada()}<div class="entrada-form"><form class="cartao-entrada" id="f-novo"><h2>Bem-vindo ao SGRH-Marávia</h2>
    <p class="mudo" style="margin-top:0">Entre com a sua conta da Repartição. Neste computador o programa vai buscar os dados à nuvem (precisa de Internet só desta vez).</p>
    <div class="campo"><label for="n-u">Utilizador</label><input id="n-u" autocomplete="username" required></div>
    <div class="campo"><label for="n-s">Palavra-passe</label><input id="n-s" type="password" autocomplete="current-password" required></div>
    <div id="n-cod" class="oculto"><div class="campo"><label for="n-c">Código de ligação</label><textarea id="n-c" rows="2" placeholder="SGRH2-…" autocomplete="off" spellcheck="false" style="font-family:monospace;font-size:12px;resize:vertical"></textarea><small class="mudo">Só é preciso nesta cópia do programa, que ainda não conhece a Repartição. Cole o código ou <a href="#" id="n-cf">abra o ficheiro do código (.txt)</a>. Mais simples: copie o programa de um computador da Repartição que já funcione – essa cópia leva a ligação e pede só o utilizador e a palavra-passe.</small><input type="file" id="n-cfi" accept=".txt,text/plain" hidden></div></div>
    <div class="campo chk" style="margin:4px 0 0"><input type="checkbox" id="n-adiar"><label for="n-adiar" style="font-weight:400;font-size:13px">Poupar megabytes: receber agora só os dados (os documentos, fotos e digitalizações ficam para depois)</label></div>
    <button class="btn prim" style="width:100%;justify-content:center;margin-top:8px;padding:11px">Entrar</button>
    <div id="n-res"></div>
    ${emb ? '' : `<div class="rodape" style="text-align:center;font-size:12px"><a href="#" id="n-mcod">Tenho um código de ligação</a> · <a href="#" id="n-config">Primeira instalação na Repartição</a></div>`}</form></div>`;
  const cf = R.$('#n-cf'), cfi = R.$('#n-cfi'), cc = R.$('#n-c');
  if (cf && cfi && cc) {
    const lerTxt = async f => { if (!f) return; const t = await f.text(); const m = t.match(/SGRH\d[-‐-―−][A-Za-z0-9_\-‐-―−=\s]+/); cc.value = (m ? m[0] : t).replace(/\s+/g, ''); };
    cf.onclick = ev => { ev.preventDefault(); cfi.click(); };
    cfi.onchange = () => lerTxt(cfi.files[0]);
    cc.addEventListener('dragover', ev => ev.preventDefault());
    cc.addEventListener('drop', ev => { if (ev.dataTransfer.files.length) { ev.preventDefault(); lerTxt(ev.dataTransfer.files[0]); } });
  }
  const mc = R.$('#n-mcod'); if (mc) mc.onclick = ev => { ev.preventDefault(); R.$('#n-cod').classList.toggle('oculto'); };
  const nc = R.$('#n-config'); if (nc) nc.onclick = async ev => { ev.preventDefault(); if (await R.confirmar('Configurar um sistema NOVO, vazio, só se faz uma vez, na primeira instalação da Repartição. Se a Repartição já usa o SGRH, entre com a sua conta. Continuar?')) R.mostrarConfiguracaoInicial(true); };
  R.ligacoesEntrada && R.ligacoesEntrada(R.$('#f-novo'));
  R.$('#f-novo').onsubmit = async ev => {
    ev.preventDefault();
    const b = R.$('#f-novo button.prim'); b.disabled = true; b.innerHTML = R.ic('loader', 'p roda') + ' A confirmar a conta…';
    const u = R.$('#n-u').value.trim(), s = R.$('#n-s').value, codigo = (R.$('#n-c') || {}).value || '', adiarDocumentos = R.$('#n-adiar').checked;
    try {
      const r = await R.api('/api/novo/entrar', { method: 'POST', corpo: { utilizador: u, senha: s, codigo, adiarDocumentos } });
      if (r.jaTem) return R.entrarDepoisDeNovo(u, s);
      R.progressoNovoComputador(u, s);
    } catch (er) { if (/ainda não conhece/.test(er.message)) R.$('#n-cod').classList.remove('oculto'); R.$('#n-res').innerHTML = `<div class="caixa-info aviso">${R.esc(er.message)}</div>`; b.disabled = false; b.textContent = 'Entrar'; }
  };
  try { const p = await R.api('/api/novo/progresso'); if (p.activo) R.progressoNovoComputador('', ''); } catch (e2) { }
};
R.entrarDepoisDeNovo = async function (u, s) {
  R.estadoServidor = await R.api('/api/estado');
  if (!u) return R.mostrarEntrada('Os dados chegaram. Entre com a sua conta.');
  const x = await R.api('/api/entrar', { method: 'POST', corpo: { utilizador: u, senha: s } }); R.eu = x.eu; R.$('#ecra-entrada').classList.add('oculto'); await R.iniciarApp();
};
R.fmtTempo = seg => seg < 60 ? Math.max(1, Math.round(seg)) + ' s' : seg < 3600 ? Math.round(seg / 60) + ' min' : R.num(seg / 3600, 1) + ' h';
R.progressoNovoComputador = function (u, s) {
  const c = R.$('#f-novo');
  c.innerHTML = `<h2 class="nao-titular">A preparar este computador</h2><p class="mudo" style="margin-top:0">A conta foi confirmada. O programa está a receber os dados da Repartição e abre logo que chegarem os essenciais; o resto continua em segundo plano.</p>
    <div id="pn-est" class="caixa-info nao-titular" style="margin-bottom:10px">${R.ic('loader', 'p roda')} A ver quanto há para receber…</div>
    <div class="prog-novo"><div class="progresso grande"><i id="pn-b" style="width:2%"></i></div><div class="prog-linha"><b id="pn-p">0%</b><span id="pn-e" class="mudo nao-titular">a ligar…</span></div><div class="prog-linha mudo nao-titular"><span id="pn-v"></span><span id="pn-t"></span></div></div>
    <div id="pn-res"></div>`;
  let pct = 0, ultimo = 0, entrou = false;
  const MB = b => R.num(b / 1048576, b < 10485760 ? 1 : 0) + ' MB';
  const tick = async () => {
    if (entrou) return;
    let p; try { p = await R.api('/api/novo/progresso'); } catch (e) { return setTimeout(tick, 2000); }
    const a = p.andamento || {};
    const seg = p.segundos || 0, gasto = p.bytes || 0, vel = seg > 8 && gasto > 262144 ? gasto / seg : 0; /* 2.16.0 (8.6): só estima depois de medir a sério (antes: «0,0 Mbit/s – 19,7 h») */ // bytes por segundo (o que passa pela rede)
    const fator = 1.37; // cifra + base64: o que passa pela rede é ~37% maior do que os ficheiros
    const tDados = +a.aReceberDados || 0, tDocs = a.docsAdiados ? 0 : (+a.aReceberDocs || 0), total = (tDados + tDocs) * fator;
    if (a.aReceberDados !== undefined) {
      const tempo = vel > 0 ? R.fmtTempo(Math.max(0, total - gasto) / vel) : '';
      R.$('#pn-est').innerHTML = `${R.ic('download', 'p')} Vai receber cerca de <b>${MB(total)}</b>: ${MB(tDados * fator)} de dados${a.docsAdiados ? ` (os documentos, ${MB((+a.aReceberDocs || 0) * fator)}, ficam para depois)` : ` e ${MB(tDocs * fator)} de documentos (${R.num(+a.docsAReceber || 0)} ficheiros)`}.${tempo ? `<br>Com esta ligação (${R.num(vel * 8 / 1e6, 1)} Mbit/s) falta${/^1 /.test(tempo) ? '' : 'm'} cerca de <b>${tempo}</b>.` : ''}`;
    }
    if (p.activo || a.activa) {
      const pb = total > 0 ? Math.round(100 * Math.min(1, (+a.recebido || 0) * fator / total)) : 0;
      pct = Math.max(pct, Math.min(99, Math.max(pb, +a.pct || 0))); ultimo = Date.now();
      R.$('#pn-b').style.width = pct + '%'; R.$('#pn-p').textContent = pct + '%';
      const fase = String(a.fase || 'a receber…').replace(/^ficheiros \((\d+) de (\d+)\)$/, 'documentos: $1 de $2');
      R.$('#pn-e').textContent = (R.nomeFaseHumana ? R.nomeFaseHumana(fase) : fase) + (vel ? '' : (seg > 2 ? ' · a medir a ligação…' : ''));
      R.$('#pn-v').textContent = seg > 2 ? `${MB(gasto)} recebidos${total ? ' de ~' + MB(total) : ''}` : '';
      R.$('#pn-t').textContent = vel > 0 && total > gasto ? `${R.num(vel * 8 / 1e6, 1)} Mbit/s` : '';
      // os dados essenciais já chegaram: entrar e deixar os documentos a chegar em segundo plano
      if (a.essencial && p.contas && u) {
        entrou = true;
        R.$('#pn-res').innerHTML = `<div class="caixa-info">${R.ic('circle-check', 'p')} Os dados chegaram. A abrir o programa; os documentos continuam a chegar em segundo plano.</div>`;
        setTimeout(() => R.entrarDepoisDeNovo(u, s).then(() => R.aviso('Pode trabalhar: os documentos continuam a chegar em segundo plano (veja o andamento em Sincronização).', 'ok')).catch(er => { entrou = false; R.$('#pn-res').innerHTML = `<div class="caixa-info aviso">${R.esc(er.message)}</div>`; }), 900);
        return;
      }
      return setTimeout(tick, 1000);
    }
    if (p.feito) {
      R.$('#pn-b').style.width = '100%'; R.$('#pn-p').textContent = '100%'; R.$('#pn-e').textContent = 'concluído';
      R.$('#pn-res').innerHTML = `<div class="caixa-info">${R.ic('circle-check', 'p')} Concluído: ${R.num(p.funcionarios)} funcionário(s) e ${R.num(p.utilizadores)} conta(s). A abrir o programa…</div>`;
      entrou = true;
      setTimeout(() => R.entrarDepoisDeNovo(u, s).catch(er => R.$('#pn-res').innerHTML = `<div class="caixa-info aviso">${R.esc(er.message)}</div>`), 900);
      return;
    }
    if (p.erro) {
      R.$('#pn-res').innerHTML = `<div class="caixa-info aviso">A transferência parou: ${R.esc(p.erro)}</div><div style="display:flex;gap:8px;margin-top:8px">${p.contas ? '<button type="button" class="btn prim" id="pn-entrar">Entrar e Continuar Depois</button>' : ''}<button type="button" class="btn" id="pn-repetir">Tentar de Novo</button></div>`;
      const pe = R.$('#pn-entrar'); if (pe) pe.onclick = () => R.entrarDepoisDeNovo(u, s);
      R.$('#pn-repetir').onclick = async () => { if (!u) return R.mostrarEntradaNovoComputador(); try { const r = await R.api('/api/novo/entrar', { method: 'POST', corpo: { utilizador: u, senha: s } }); if (r.jaTem) return R.entrarDepoisDeNovo(u, s); R.progressoNovoComputador(u, s); } catch (er) { R.erro(er); } };
      return;
    }
    if (Date.now() - ultimo < 15000 || !ultimo) return setTimeout(tick, 1000);
  };
  tick();
};

/* 2.8 – Painel: enquanto os dados chegam, mostra o progresso em vez de «Ainda não existem funcionários» */
R.avisoAReceber = function (el) {
  const cx = el.querySelector('#pn-vazio'); if (!cx) return;
  const t = async () => {
    if (!cx.isConnected) return;
    let e; try { e = await R.api('/api/sync/estado'); } catch (er) { return; }
    const a = e.andamento || {};
    if (a.activa) { cx.className = 'caixa-info'; cx.innerHTML = `${R.ic('loader', 'p roda')} A receber os dados da nuvem da Repartição… <b>${+a.pct || 0}%</b> <span class="mudo">(${R.esc(a.fase || '')})</span><div class="progresso" style="margin-top:6px"><i style="width:${+a.pct || 0}%"></i></div>`; return setTimeout(t, 1500); }
    if (cx.dataset.estava === '1') { await R.carregarTudo(); return R.encaminhar(); }
    if (e.configurada) { cx.className = 'caixa-info'; cx.innerHTML = `Ainda não chegaram funcionários a este computador. <a href="#" id="pn-sync">Receber agora da nuvem</a>${e.ultimoErro ? ` <span class="mudo">– última tentativa: ${R.esc(e.ultimoErro)}</span>` : ''}`; const a2 = cx.querySelector('#pn-sync'); if (a2) a2.onclick = async ev => { ev.preventDefault(); cx.dataset.estava = '1'; await R.api('/api/sync/agora', { method: 'POST' }).catch(R.erro); setTimeout(t, 800); }; return; }
    cx.className = 'caixa-info aviso'; cx.innerHTML = 'Ainda não existem funcionários registados.' + (R.pode('admin') ? ' Carregue a base inicial, restaure uma cópia ou importe do Excel em <a href="#/importar">Importar / Exportar</a>.' : '');
  };
  cx.dataset.estava = ''; const t0 = async () => { const e = await R.api('/api/sync/estado').catch(() => ({})); if ((e.andamento || {}).activa) cx.dataset.estava = '1'; t(); }; t0();
};

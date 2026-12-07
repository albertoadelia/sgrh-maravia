/* SGRH-Marávia 2.15.2 – Fase 6 do plano.
   6.2 O mesmo funcionário só uma vez: grupos de fichas repetidas (NUIT, BI ou nome + data de nascimento)
       e «Juntar Fichas» (feito no servidor, com todos os registos associados).
   6.3 Monitorização de Segurança (Administração). */
'use strict';
(function () {
  if (!window.R) return;
  const WEB = () => !!window.SGRH_WEB;

  /* ---------------- 6.2 fichas repetidas ---------------- */
  R.gruposDuplicados = function () {
    const F = R.dados.funcionarios || [];
    const grupos = new Map();
    const juntar = (k, f, porque) => { if (!grupos.has(k)) grupos.set(k, { porque, fs: new Set() }); grupos.get(k).fs.add(f); };
    const por = (chave, porque) => { const m = new Map(); F.forEach(f => { const k = chave(f); if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(f); }); m.forEach((l, k) => { if (l.length > 1) l.forEach(f => juntar(porque + ':' + k, f, porque)); }); };
    por(f => String(f.nuit || '').replace(/\D/g, '').length >= 9 ? String(f.nuit).replace(/\D/g, '') : '', 'NUIT');
    por(f => String(f.bi || '').replace(/[^A-Z0-9]/gi, '').toUpperCase().length >= 6 ? String(f.bi).replace(/[^A-Z0-9]/gi, '').toUpperCase() : '', 'BI');
    por(f => f.nome && f.dataNasc ? R.semAcento(f.nome).replace(/\s+/g, ' ').trim() + '|' + f.dataNasc : '', 'Nome e data de nascimento');
    // um grupo por conjunto de pessoas (o mesmo par pode aparecer por NUIT e por BI)
    const vistos = new Set(), out = [];
    grupos.forEach(g => { const ids = [...g.fs].map(f => f.id).sort(); const k = ids.join('|'); if (vistos.has(k)) { out.find(x => x.chave === k).porque.push(g.porque); return; } vistos.add(k); out.push({ chave: k, porque: [g.porque], fs: [...g.fs] }); });
    return out;
  };
  const preenchidos = f => Object.keys(f).filter(k => f[k] != null && f[k] !== '' && !/^(id|criado|actualizado)/.test(k)).length;
  const associados = id => (R.COLS || []).reduce((n, c) => n + ((R.dados[c] || []).filter(x => x && x.funcionarioId === id).length), 0);
  R.envolverRota && R.envolverRota('/qualidade', el => {
    if (el.querySelector('#dup-juntar') || !R.pode('editar')) return;
    const g = R.gruposDuplicados();
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'dup-juntar';
    const podeJuntar = R.eu && R.eu.perfil === 'Administrador' && !WEB();
    c.innerHTML = `<h3>${R.ic('users', 'p')} O Mesmo Funcionário Só Uma Vez – Fichas Repetidas (${g.length})</h3>
      ${g.length ? `<p class="mudo" style="margin-top:0">Fichas que parecem ser da mesma pessoa (por exemplo, registada num computador e também na Web). «Juntar» guarda a ficha mais completa, completa os campos vazios com os da outra, passa para ela todos os registos associados (movimentos, avaliações, faltas, formações, anexos, remunerações, previdência…) e manda a outra para a Reciclagem. ${podeJuntar ? '' : '<b>Só o Administrador, no programa de computador, pode juntar fichas.</b>'}</p>
      <div class="tabela-env"><table class="simples"><thead><tr><th>Porquê</th><th>Fichas (registos associados)</th><th></th></tr></thead><tbody>${g.map((x, i) => { const ord = x.fs.slice().sort((a, b) => (preenchidos(b) + associados(b.id)) - (preenchidos(a) + associados(a.id))); return `<tr><td>${R.esc(x.porque.join(', '))}</td><td>${ord.map((f, j) => `<a href="#/funcionario/${R.esc(f.id)}">${R.esc(f.nome)}</a> <small class="mudo">(${R.esc(f.id)} · ${associados(f.id)} reg.)</small>${j === 0 ? ' <span class="etiqueta verde">fica</span>' : ''}`).join('<br>')}</td><td>${podeJuntar && ord.length === 2 ? `<button class="btn peq" data-dj="${i}">Juntar</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="mudo" style="margin:0">Não há fichas repetidas.</p>'}`;
    const ref = el.querySelector('.grelha') || el.querySelector('.cartao');
    ref ? ref.insertAdjacentElement('afterend', c) : el.appendChild(c);
    R.iconizar && R.iconizar(c);
    c.querySelectorAll('[data-dj]').forEach(b => b.onclick = async () => {
      const x = g[+b.dataset.dj]; const ord = x.fs.slice().sort((a, bb) => (preenchidos(bb) + associados(bb.id)) - (preenchidos(a) + associados(a.id)));
      const [fica, sai] = ord;
      if (!await R.confirmar(`Juntar as fichas?\n\nFica: ${fica.nome} (${fica.id})\nSai: ${sai.nome} (${sai.id})\n\nOs registos associados à segunda passam para a primeira e a segunda vai para a Reciclagem. Fica na Auditoria.`)) return;
      try { const o = await R.api('/api/funcionarios/juntar', { method: 'POST', corpo: { manter: fica.id, juntar: sai.id } }); R.aviso('Fichas juntas. Campos completados: ' + (o.completados.length ? o.completados.join(', ') : 'nenhum') + '.', 'ok'); await R.carregarTudo(); R.encaminhar(); }
      catch (e) { R.erro ? R.erro(e) : R.aviso(e.message, 'erro'); }
    });
  });

  /* ---------------- 6.3 Monitorização de Segurança ---------------- */
  const g = (R.MENU || []).find(x => x[0] === 'Administração');
  if (g && !g[1].some(i => i[0] === '#/seguranca')) { const k = g[1].findIndex(i => i[0] === '#/auditoria'); g[1].splice(k >= 0 ? k + 1 : g[1].length, 0, ['#/seguranca', 'shield-check', 'Monitorização de Segurança', 'admin']); }
  R.rota('/seguranca', async function (el) {
    if (!R.pode('admin') || WEB()) { el.innerHTML = '<div class="caixa-info aviso">A Monitorização de Segurança é dos Administradores, no programa de computador.</div>'; return; }
    el.innerHTML = R.cabPagina('Monitorização de Segurança', 'Entradas falhadas, bloqueios, sessões abertas, acessos reservados (e os que caducam), contas a rever, Portal do Funcionário e cópias – nos últimos 7 dias.', `<button class="btn" id="sg-act">${R.ic('refresh-ccw-dot', 'p')} Actualizar</button>`) + `<div id="sg-res"><div class="vazio">${R.ic('loader', 'p roda')} A ler…</div></div>`;
    R.$('#sg-act').onclick = () => R.encaminhar();
    let d; try { d = await R.api('/api/seguranca/resumo', { daPagina: true }); } catch (e) { R.$('#sg-res').innerHTML = `<div class="caixa-info perigo">${R.esc(e.message)}</div>`; return; }
    const c = d.contagens || {}, falhas = (c['falha de acesso'] || 0) + (c['falha de desbloqueio'] || 0);
    const cad = (d.acessos || []).filter(a => a.estado === 'caducado' || a.estado === 'caduca em breve');
    const diasCopia = d.ultimaCopia ? Math.floor((Date.now() - Date.parse(d.ultimaCopia)) / 864e5) : null;
    const tab = (l, cols) => l.length ? `<div class="tabela-env" style="max-height:320px"><table class="simples"><thead><tr>${cols.map(x => `<th>${x[1]}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr>${cols.map(x => `<td>${x[2] ? x[2](r) : R.esc(r[x[0]] == null ? '' : r[x[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="mudo">Nada a assinalar.</p>';
    R.$('#sg-res').innerHTML = `<div class="grelha g4">
      <div class="kpi ${falhas > 10 ? 'perigo' : falhas ? 'alerta' : ''}"><span class="rot">Entradas falhadas</span><span class="val">${falhas}</span><span class="sub">${c.entrar || 0} entradas com sucesso</span></div>
      <div class="kpi ${d.bloqueadas.length ? 'alerta' : ''}"><span class="rot">Contas bloqueadas agora</span><span class="val">${d.bloqueadas.length}</span><span class="sub">${R.esc(d.bloqueadas.join(', ') || 'nenhuma')}</span></div>
      <div class="kpi"><span class="rot">Sessões abertas</span><span class="val">${d.sessoes.length}</span><span class="sub">${d.sessoes.filter(s => s.bloqueada).length} bloqueada(s)</span></div>
      <div class="kpi ${cad.length ? 'alerta' : ''}"><span class="rot">Acessos reservados</span><span class="val">${d.acessos.length}</span><span class="sub">${cad.length} caducado(s) ou a caducar</span></div></div>
      <div class="grelha g4" style="margin-top:12px">
      <div class="kpi"><span class="rot">Contas activas</span><span class="val">${d.contas.total - d.contas.inactivas}</span><span class="sub">${d.contas.administradores} Administrador(es), ${d.contas.maximos} máximo(s)</span></div>
      <div class="kpi ${d.contas.mudarSenha ? 'alerta' : ''}"><span class="rot">A mudar a palavra-passe</span><span class="val">${d.contas.mudarSenha}</span><span class="sub">reposta pelo Administrador</span></div>
      <div class="kpi ${diasCopia == null || diasCopia > 2 ? 'alerta' : ''}"><span class="rot">Última cópia</span><span class="val">${diasCopia == null ? '—' : diasCopia + ' d'}</span><span class="sub">${d.ultimaCopia ? R.fdh(d.ultimaCopia) : 'nenhuma cópia encontrada'}</span></div>
      <div class="kpi"><span class="rot">Portal / Google</span><span class="val">${d.portal.activo ? 'Ligado' : 'Desligado'}</span><span class="sub">Google na Web: ${d.google ? 'activo' : 'desligado'} · Portal: ${(c['portal:entrar'] || 0)} entrada(s), ${(c['portal:falha de acesso'] || 0)} recusa(s)</span></div></div>
      <div class="grelha g2" style="margin-top:14px">
        <div class="cartao"><h3>Últimas Falhas</h3>${tab(d.ultimasFalhas, [['data', 'Quando', r => R.fdh(r.data)], ['utilizador', 'Conta'], ['resumo', 'O que foi'], ['ip', 'Rede']])}</div>
        <div class="cartao"><h3>Redes com Mais Falhas</h3>${tab(d.ipsFalhas, [['ip', 'Rede'], ['n', 'Falhas']])}</div>
      </div>
      <div class="cartao"><h3>Acessos Reservados e Prazos</h3>${tab(d.acessos, [['nome', 'Conta', r => R.esc(r.nome || r.utilizador)], ['acesso', 'Acesso'], ['ate', 'Até', r => r.ate ? R.fd(r.ate) : '—'], ['estado', 'Estado', r => `<span class="etiqueta ${r.estado === 'caducado' ? 'verm' : r.estado === 'caduca em breve' ? 'lar' : 'verde'}">${R.esc(r.estado)}</span>`]])}</div>
      <div class="cartao"><h3>Sessões Abertas</h3>${tab(d.sessoes, [['utilizador', 'Conta'], ['perfil', 'Perfil'], ['ip', 'Rede'], ['criada', 'Entrou', r => R.fdh(r.criada)], ['visto', 'Última actividade', r => R.fdh(r.visto)], ['bloqueada', 'Estado', r => r.bloqueada ? 'bloqueada' : 'activa']])}</div>
      <p class="mudo">Eliminações: ${c.eliminar || 0} · Eliminações definitivas: ${c['eliminar definitivamente'] || 0} · Exportações: ${c.exportar || 0} · Consultas reservadas: ${c.consultar || 0} · Fichas juntas: ${c.juntar || 0} (últimos 7 dias). Pormenores na Auditoria.</p>`;
    R.iconizar && R.iconizar(R.$('#sg-res'));
  });
})();

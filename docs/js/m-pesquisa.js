/* SGRH-Marávia 2.14.6 – Pesquisa global (126): procura num só lugar nos registos a que a conta
   tem direito, respeitando SEMPRE os acessos reservados (Remunerações, Previdência Social e
   Saúde) e as regras da Consulta (só leitura; sem avaliações, processos nem dados de escrita).
   As regras espelham o servidor-navegador.js (colVisivel/redigir) e o menu (R.pode).
   Autor: Alberto Adélia Manhice */
'use strict';

// retira acentos e passa a minúsculas, para «Ação» encontrar «acção» e «MaraVia» encontrar «marávia»
R.semAcentos = s => { try { return (s == null ? '' : String(s)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { return String(s || '').toLowerCase(); } };

// fontes de pesquisa: cada uma diz onde procura (campos), quem pode vê-la e para onde liga.
// pode() segue as MESMAS regras do menu e do servidor Web; nada aqui é mais brando.
R.PESQUISA_FONTES = () => {
  const cons = (R.eu || {}).perfil === 'Consulta';
  const nom = id => { const f = R.porId('funcionarios', id); return f ? f.nome : ''; };
  return [
    { k: 'funcionarios', l: 'Funcionários', ic: 'users', pode: () => true,
      procura: f => [f.nome, f.nuit, f.nProcesso, f.carreira, f.categoria, f.situacao],
      liga: f => '#/funcionario/' + f.id,
      descreve: f => [R.local && R.local(f), f.carreira, f.situacao].filter(Boolean).join(' · ') },
    { k: 'unidades', l: 'Escolas e Sectores', ic: 'school', pode: () => true,
      procura: u => [u.nome, u.tipo, u.codigo, u.distrito],
      liga: u => '#/unidade/' + u.id,
      descreve: u => [u.tipo, u.codigo].filter(Boolean).join(' · ') },
    { k: 'movimentos', l: 'Movimentos e Actos', ic: 'repeat', pode: () => true,
      procura: m => [m.tipo, m.despacho, m.documento, nom(m.funcionarioId)],
      liga: m => m.funcionarioId ? '#/funcionario/' + m.funcionarioId + '/movimentos' : '#/movimentos',
      descreve: m => [nom(m.funcionarioId), m.tipo, R.fdh && R.fdh(m.data)].filter(Boolean).join(' · ') },
    { k: 'ausencias', l: 'Assiduidade', ic: 'clock', pode: () => true,
      // 2.14.6: os motivos de Saúde seguem a mesma máscara do servidor (Licença (motivo reservado))
      procura: a => [(R.pode('previdencia') ? a.observacoes : ''), a.tipo, nom(a.funcionarioId)].filter(Boolean),
      liga: a => a.funcionarioId ? '#/funcionario/' + a.funcionarioId + '/assiduidade' : '#/assiduidade',
      descreve: a => [nom(a.funcionarioId), a.reservado === true ? 'Licença (motivo reservado)' : a.tipo, R.fdh && R.fdh(a.inicio || a.data)].filter(Boolean).join(' · ') },
    { k: 'avaliacoes', l: 'Avaliação do Desempenho', ic: 'star', pode: () => !cons,
      procura: a => [nom(a.funcionarioId), a.ano, a.comentario, a.classificacao],
      liga: a => a.funcionarioId ? '#/funcionario/' + a.funcionarioId + '/avaliacoes' : '#/avaliacao',
      descreve: a => [nom(a.funcionarioId), a.ano ? 'ano ' + a.ano : '', a.classificacao].filter(Boolean).join(' · ') },
    { k: 'formacoes', l: 'Formação e Capacitação', ic: 'graduation-cap', pode: () => true,
      procura: f => [f.tema, f.curso, f.entidade, nom(f.funcionarioId)],
      liga: f => f.funcionarioId ? '#/funcionario/' + f.funcionarioId + '/formacao' : '#/formacao',
      descreve: f => [nom(f.funcionarioId), f.entidade, f.ano || R.fdh && R.fdh(f.inicio)].filter(Boolean).join(' · ') },
    { k: 'documentos', l: 'Documentos', ic: 'file-text', pode: () => true,
      procura: d => [d.titulo, d.tipo, d.descricao, d.observacoes, nom(d.funcionarioId)],
      liga: d => d.funcionarioId ? '#/funcionario/' + d.funcionarioId + '/processo' : '#/documentos',
      descreve: d => [nom(d.funcionarioId), d.tipo, R.fdh && R.fdh(d.data)].filter(Boolean).join(' · ') },
    { k: 'processos', l: 'Processos Individuais', ic: 'folder-open', pode: () => !cons,
      procura: p => [p.tipo, p.numero, p.estado, nom(p.funcionarioId)],
      liga: p => p.funcionarioId ? '#/funcionario/' + p.funcionarioId + '/processo' : '#/processos',
      descreve: p => [nom(p.funcionarioId), p.tipo, p.estado].filter(Boolean).join(' · ') },
    { k: 'quadro', l: 'Quadro de Pessoal', ic: 'calculator', pode: () => true,
      procura: q => [q.carreira, q.despacho, q.observacoes],
      liga: () => '#/planificacao',
      descreve: q => [q.carreira, q.despacho].filter(Boolean).join(' · ') },
    { k: 'sugestoes', l: 'Sugestões', ic: 'message-square-plus', pode: () => true,
      // a Consulta só vê as suas (mesma regra do servidor)
      filtro: s => !cons || s.criadoPor === (R.eu || {}).utilizador,
      procura: s => [s.titulo, s.descricao, s.modulo],
      liga: () => '#/sugestoes',
      descreve: s => [s.modulo, s.tipo, s.estado || 'Recebida'].filter(Boolean).join(' · ') },
    { k: 'remuneracoes', l: 'Remunerações', ic: 'wallet', pode: () => R.pode('remuneracoes'),
      procura: r => [nom(r.funcionarioId), r.mes, r.ano, r.organica],
      liga: r => r.funcionarioId && R.pode('remuneracoes') ? '#/funcionario/' + r.funcionarioId + '/remuneracao' : '#/remuneracoes',
      descreve: r => [nom(r.funcionarioId), r.mes ? r.mes + '/' + (r.ano || '') : ''].filter(Boolean).join(' · ') },
    { k: 'previdencia', l: 'Previdência Social', ic: 'shield-plus', pode: () => R.pode('previdencia'),
      procura: p => [p.tipo, p.estado, nom(p.funcionarioId), R.pode('previdencia') ? p.observacoes : ''].filter(Boolean),
      liga: p => p.funcionarioId ? '#/funcionario/' + p.funcionarioId : '#/previdencia',
      descreve: p => [nom(p.funcionarioId), p.tipo, p.estado].filter(Boolean).join(' · ') },
  ].filter(f => f.pode());
};

// realiza a pesquisa: devolve grupos { k, l, ic, itens } com no máximo 50 por grupo
R.pesquisaGlobal = async function (texto, ligados) {
  const t = R.semAcentos(texto).trim();
  if (t.length < 2) return { grupos: [], total: 0, texto: t };
  const casas = R.semAcentos(texto).trim().split(/\s+/).filter(Boolean); // todas as palavras têm de aparecer
  const casa = s => { const x = R.semAcentos(s); return casas.every(c => x.includes(c)); };
  const fontes = R.PESQUISA_FONTES().filter(f => !ligados || ligados.includes(f.k));
  const grupos = []; let total = 0;
  for (const f of fontes) {
    const lista = (R.dados[f.k] || []).filter(o => f.filtro ? f.filtro(o) : true);
    const itens = [];
    for (const o of lista) {
      const campos = f.procura(o) || [];
      const onde = campos.findIndex(c => casa(c));
      if (onde < 0) continue;
      // 2.14.6: nada de dados reservados no resultado — só campos próprios de cada fonte
      itens.push({ o, onde, campo: campos[onde] });
      if (itens.length >= 50) break;
    }
    if (itens.length) { grupos.push({ k: f.k, l: f.l, ic: f.ic, itens: itens.map(x => ({ liga: f.liga(x.o), titulo: f.descreve(x.o) || R.esc(f.l), campo: x.campo })) }); total += itens.length; }
  }
  // Biblioteca (catálogo serve-se por API; pesquisa também, para quem abre a página)
  if ((!ligados || ligados.includes('biblioteca'))) {
    try {
      const cat = await R.api('/api/biblioteca');
      const itens = [];
      for (const d of cat) {
        const campos = [d.titulo, d.categoria, d.nota, d.estado];
        if (campos.some(c => casa(c))) { itens.push({ liga: '#/biblioteca', titulo: [d.categoria, d.estado].filter(Boolean).join(' · '), campo: d.titulo }); if (itens.length >= 50) break; }
      }
      if (itens.length) { grupos.push({ k: 'biblioteca', l: 'Biblioteca', ic: 'library', itens }); total += itens.length; }
    } catch (e) { /* sem ligação: a Biblioteca entra noutra procura */ }
  }
  // Mensagens: a API (/api/mensagens) já devolve SÓ as da própria conta; aqui confirma-se de novo
  // a mesma regra do módulo de mensagens, sem mensagens apagadas nem de terceiros.
  if ((!ligados || ligados.includes('mensagens'))) {
    try {
      const eu = (R.eu || {}).utilizador;
      const msgs = (await R.api('/api/mensagens')).mensagens || [];
      const itens = [];
      for (const m of msgs) {
        if (m.apagada) continue;
        if (m.de !== eu && !(m.para || []).includes(eu)) continue; // defesa em profundidade
        const campos = [m.assunto, m.texto, m.deNome];
        if (campos.some(c => casa(c))) { itens.push({ liga: '#/mensagens', titulo: [m.deNome || m.de, R.fdh && R.fdh(m.quando)].filter(Boolean).join(' · '), campo: m.assunto || String(m.texto || '').slice(0, 80) }); if (itens.length >= 50) break; }
      }
      if (itens.length) { grupos.push({ k: 'mensagens', l: 'Mensagens', ic: 'message-circle', itens }); total += itens.length; }
    } catch (e) { /* mensagens só pesquisáveis com a ligação aberta */ }
  }
  return { grupos, total, texto: t };
};

R.rota('/pesquisa', function (el) {
  const fontes = R.PESQUISA_FONTES();
  el.innerHTML = R.cabPagina('Pesquisa Global', 'Procura num só lugar por nome, NUIT, número de processo, assunto, título, tipo ou texto — nos registos a que a sua conta tem direito. Os dados reservados (Remunerações, Previdência Social e Saúde) só aparecem a quem tem autorização.',
    `<div class="pesq-barra"><input id="pg-q" type="search" placeholder="Escreva duas letras ao menos e prima Enter…" aria-label="Texto a pesquisar" autocapitalize="none" spellcheck="false"><button class="btn prim" id="pg-go" type="button">${R.ic('search')} Pesquisar</button></div>
     <div class="pesq-fontes" role="group" aria-label="Onde pesquisar">${fontes.map(f => `<label class="pesq-chip"><input type="checkbox" id="pg-f-${f.k}" checked> ${R.ic(f.ic, 'p')} ${R.esc(f.l)}</label>`).join('')}<label class="pesq-chip"><input type="checkbox" id="pg-f-biblioteca" checked> ${R.ic('library', 'p')} Biblioteca</label><label class="pesq-chip"><input type="checkbox" id="pg-f-mensagens" checked> ${R.ic('message-circle', 'p')} Mensagens</label></div>`) +
    `<div id="pg-res" class="pesq-resultados" aria-live="polite"></div>`;
  const correr = async () => {
    const t = R.$('#pg-q').value.trim();
    const ligados = fontes.map(f => f.k).concat(['biblioteca', 'mensagens']).filter(k => { const c = R.$('#pg-f-' + k); return c && c.checked; });
    const zona = R.$('#pg-res');
    if (t.length < 2) { zona.innerHTML = '<div class="caixa-info">Escreva pelo menos duas letras e prima Enter. A pesquisa procura em todos os campos à vez e mostra apenas o que a sua conta pode ver.</div>'; return; }
    zona.innerHTML = '<div class="vazio">A pesquisar…</div>';
    const r = await R.pesquisaGlobal(t, ligados);
    if (!r.total) { zona.innerHTML = `<div class="caixa-info">Nada encontrado para «${R.esc(t)}» nos registos a que a sua conta tem direito. Experimente menos palavras ou outra grafia (sem acentos também encontra).</div>`; return; }
    zona.innerHTML = `<p class="mudo" style="margin-top:0">${r.total} resultado(s) para «${R.esc(t)}». Os dados reservados só aparecem a contas autorizadas.</p>` + r.grupos.map(g =>
      `<div class="cartao"><h3>${R.ic(g.ic)} ${R.esc(g.l)} <span class="etiqueta azul">${g.itens.length}</span></h3><div class="pesq-lista">` + g.itens.map(i => {
        const res = R.esc(String(i.campo == null ? '' : i.campo).slice(0, 160));
        return `<a class="pesq-linha" href="${i.liga}">${R.ic(g.ic, 'p')} <span class="pesq-tudo">${R.esc(String(i.titulo == null ? '' : i.titulo).slice(0, 200))}</span><small class="pesq-campo">${res}</small></a>`;
      }).join('') + '</div></div>').join('');
  };
  R.$('#pg-go').onclick = correr;
  R.$('#pg-q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); correr(); } };
  setTimeout(() => { const q = R.$('#pg-q'); if (q) q.focus(); }, 60);
});

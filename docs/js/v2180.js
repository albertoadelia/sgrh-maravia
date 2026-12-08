/* SGRH-Marávia 2.18.0 – pedido de 8/12/2026 (plano «SGRH-Marávia 2.18.0 – Plano»).
   Skills: ui-ux-pro-max (separadores fixos e previsíveis, contraste ≥ 4,5:1, alvos ≥ 44 px, mensagens junto
   do campo), impeccable/unslop (um acento de cor, movimento curto e com sentido), dataviz (radar por ano,
   anos sem critérios esbatidos e explicados), ux-copy (textos claros, «palavra-passe»).
   1. Radar do perfil de desempenho por ano, com botões dos anos e comparação de dois anos.
   2. Separadores (ficha do funcionário, Formação…): ao trocar, a barra fica onde estava e o separador
      escolhido fica à vista – a página deixa de saltar para cima.
   3. Reciclagem: pré-visualizar o documento ou o anexo antes de repor ou eliminar definitivamente,
      com nomes de campos que se entendem.
   4. Sincronização › Estado: ensaio do envio de e-mails, com a causa exacta quando falha.
   5. Caixa de anexos mais clara: três botões grandes, cada um com a sua explicação.
   Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  if (!window.R) return;
  const reduzir = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 0. situação do funcionário nas listas (activos, transferidos, falecidos…) ---------------- */
  const SITS = [['activos', 'Activos'], ['transferidos', 'Transferidos'], ['falecidos', 'Falecidos'], ['aposentados', 'Aposentados'], ['outros', 'Outras saídas'], ['todos', 'Todos']];
  R.passaSituacao = function (f, v) {
    const sit = ((R.estadoEfectivo && R.estadoEfectivo(f)) || {}).sit || f.situacao || '';
    switch (v) {
      case 'todos': return true;
      case 'transferidos': return sit === 'Transferido';
      case 'falecidos': return sit === 'Falecido';
      case 'aposentados': return sit === 'Aposentado';
      case 'outros': return !R.activo(f) && !['Transferido', 'Falecido', 'Aposentado'].includes(sit);
      default: return R.activo(f);
    }
  };
  R.seletorSituacao = (id, valor = 'activos') => `<label class="sel-sit">${R.ic('filter', 'p')}<span class="sr-only">Situação</span><select id="${id}" aria-label="Situação dos funcionários">${SITS.map(([k, l]) => `<option value="${k}" ${k === valor ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;

  /* ---------------- 1. radar do perfil de desempenho, por ano ---------------- */
  const pc = a => (R.pontosCriterios ? R.pontosCriterios(a) : []);
  R.cartaoPerfilDesempenho = function (c, f) {
    if (c.querySelector('.cartao-perfil-desemp')) return;
    const fichas = R.fichasComPontos(f.id); // com notas por critério, da mais recente
    const hist = (R.dados.avaliacoes || []).filter(a => a.funcionarioId === f.id && a.final !== '' && a.final != null).sort((a, b) => a.ano - b.ano);
    const anos = Array.from(new Set(hist.map(a => +a.ano).concat(fichas.map(a => +a.ano)))).sort((a, b) => a - b);
    const porAno = {}; fichas.forEach(a => { if (!porAno[a.ano]) porAno[a.ano] = a; });
    let anoA = fichas[0] ? +fichas[0].ano : null, anoB = null;
    const div = document.createElement('div'); div.className = 'cartao cartao-perfil-desemp';
    const media = hist.length ? hist.reduce((s, a) => s + +a.final, 0) / hist.length : null;
    const ult = hist[hist.length - 1];
    const def0 = R.SAD[(fichas[0] || {}).categoria] || R.SAD[R.categoriaSAD(f)] || R.SAD.tecnico;
    div.innerHTML = `<h3>${R.ic('radar', 'p')} Perfil de Desempenho e Competências</h3>
      <p class="mudo" style="margin-top:0">Ficha mais recente: <b>${R.esc(def0.nome)}</b>${R.emSala(f) ? '' : R.eDocente(f) ? ' (docente em funções administrativas – avaliado como técnico)' : ''}.</p>
      ${!anos.length ? `<div class="vazio">Ainda sem avaliações registadas.${R.pode('editar') ? ' Use «Lançar histórico» no separador Avaliações para registar as classificações.' : ''}</div>` : `
      <div class="radar-anos" role="group" aria-label="Escolher o ano do radar">${anos.map(y => `<button type="button" class="radar-ano${porAno[y] ? '' : ' sem'}" data-ano="${y}" ${porAno[y] ? '' : `aria-disabled="true" title="${y}: só há a nota final, sem notas por critério"`}>${y}</button>`).join('')}
        ${fichas.length > 1 ? '<label class="radar-comp"><input type="checkbox" id="rd-comp"> Comparar com outro ano</label>' : ''}</div>
      <div class="grelha g2" style="gap:14px"><div>${fichas.length ? '<div class="graf radar-graf" style="height:330px"><canvas class="g-radar"></canvas></div><p class="fonte" id="rd-fonte"></p>' : '<div class="vazio">Sem notas por critério: só classificações finais. Leia a ficha anexada («Extrair para a Ficha») para ver o radar.</div>'}</div>
       <div><div class="estado-sync" style="margin-top:0"><div><small>Última classificação</small><b>${ult ? R.num(+ult.final, 2) + ' · ' + R.esc(R.mencaoDe ? R.mencaoDe(ult) : ((R.classificar(+ult.final) || {}).n || '')) : '–'}</b></div><div><small>Média ${hist.length ? hist[0].ano + '–' + ult.ano : ''}</small><b>${media != null ? R.num(media, 2) : '–'}</b></div><div><small>Anos avaliados</small><b>${hist.length}</b></div></div>
        ${hist.length > 1 ? '<div class="graf" style="height:220px"><canvas class="g-tend"></canvas></div>' : ''}
        <div id="rd-fortes" style="margin-top:8px"></div></div></div>`}`;
    c.appendChild(div);
    const cv = div.querySelector('.g-radar'); let graf = null;
    const C = R.CORES || ['#13684b', '#c05621', '#2b6cb0'];
    const conjunto = (a, i) => { const p = pc(a); return { label: String(a.ano), data: p.map(x => x.v), borderColor: C[i], backgroundColor: C[i] + (i ? '22' : '40'), borderDash: i ? [5, 4] : [], pointRadius: i ? 2 : 3 }; };
    const desenhar = () => {
      if (!cv || !anoA || !porAno[anoA]) return;
      const a = porAno[anoA]; const pa = pc(a);
      const b = anoB && porAno[anoB] && porAno[anoB].categoria === a.categoria ? porAno[anoB] : null;
      const dados = { labels: pa.map(x => x.curto), datasets: [conjunto(a, 0)].concat(b ? [conjunto(b, 1)] : []) };
      if (graf && graf.data.labels.join('|') === dados.labels.join('|')) { graf.data.datasets = dados.datasets; graf.update(reduzir() ? 'none' : undefined); }
      else {
        if (graf) try { graf.destroy(); } catch (e) { }
        graf = R.grafico(cv, { type: 'radar', data: dados, options: { maintainAspectRatio: false, animation: reduzir() ? false : { duration: 450, easing: 'easeOutQuart' }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { title: it => (pa[it[0].dataIndex] || {}).c } } }, scales: { r: { min: 0, max: 20, ticks: { stepSize: 5, backdropColor: 'transparent' }, pointLabels: { font: { size: 10.5 } } } } } });
      }
      const fonte = div.querySelector('#rd-fonte');
      if (fonte) fonte.textContent = `Pontuação por critério (0–20) em ${anoA} – ${R.nomeCurtoModelo ? R.nomeCurtoModelo(a.categoria) : ''}${b ? ', comparada com ' + anoB : anoB ? ` (${anoB} tem outro modelo de ficha: não se sobrepõe)` : ''}.`;
      const fo = div.querySelector('#rd-fortes'); if (fo) fo.innerHTML = R.pontosFortes ? R.pontosFortes(a) : '';
      div.querySelectorAll('.radar-ano').forEach(x => { const y = +x.dataset.ano; x.classList.toggle('activo', y === anoA); x.classList.toggle('comp', y === anoB); x.setAttribute('aria-pressed', String(y === anoA || y === anoB)); });
    };
    div.querySelectorAll('.radar-ano').forEach(x => x.onclick = () => {
      const y = +x.dataset.ano;
      if (!porAno[y]) return R.aviso(`${y}: só há a nota final, sem notas por critério. Leia a ficha desse ano para ver o radar.`, 'aviso');
      const comp = div.querySelector('#rd-comp');
      if (comp && comp.checked && y !== anoA) anoB = anoB === y ? null : y; else { anoA = y; if (anoB === y) anoB = null; }
      desenhar();
    });
    const comp = div.querySelector('#rd-comp');
    if (comp) comp.onchange = () => { if (!comp.checked) anoB = null; else { const o = fichas.find(a => +a.ano !== anoA && a.categoria === (porAno[anoA] || {}).categoria); anoB = o ? +o.ano : null; } desenhar(); };
    desenhar();
    const ct = div.querySelector('.g-tend');
    if (ct) R.grafico(ct, { type: 'line', data: { labels: hist.map(a => String(a.ano)), datasets: [{ label: 'Classificação final', data: hist.map(a => +a.final), borderColor: C[2] || C[0], backgroundColor: (C[2] || C[0]) + '33', fill: true, tension: .25 }] }, options: { maintainAspectRatio: false, animation: reduzir() ? false : undefined, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 20 } } } },
      ano => { const y = +ano; if (porAno[y]) { anoA = y; if (anoB === y) anoB = null; desenhar(); } });
  };

  /* ---------------- 2. separadores que não fazem a página saltar ---------------- */
  // O conteúdo desloca-se dentro de #conteudo (não na janela). Ao clicar num separador guarda-se a posição
  // da barra no ecrã; depois de a página nova aparecer, repõe-se a barra no mesmo sítio e o separador
  // escolhido fica à vista na barra (no telemóvel, a barra desliza até ele).
  let navSep = null;
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('#conteudo .separadores a, #conteudo .cf-tabs a, #conteudo [role=tablist] a');
    if (!a) return;
    const barra = a.closest('.separadores, .cf-tabs, [role=tablist]');
    navSep = { y: barra.getBoundingClientRect().top, sl: barra.scrollLeft, quando: Date.now(), href: a.getAttribute('href') || '' };
  }, true);
  const reporSeparador = (tentativa = 0) => {
    const cont = document.getElementById('conteudo'); if (!cont) return;
    const barra = cont.querySelector('.separadores, .cf-tabs');
    const act = barra && barra.querySelector('a.activo, a[aria-selected="true"], .activo');
    if (!barra || !act) { if (tentativa < 20) setTimeout(() => reporSeparador(tentativa + 1), 50); return; }
    if (navSep && Date.now() - navSep.quando < 4000) {
      const dy = barra.getBoundingClientRect().top - navSep.y;
      if (Math.abs(dy) > 2) cont.scrollTop += dy;
      barra.scrollLeft = navSep.sl;
    }
    const rb = barra.getBoundingClientRect(), ra = act.getBoundingClientRect();
    if (ra.left < rb.left + 8 || ra.right > rb.right - 8) barra.scrollTo({ left: barra.scrollLeft + (ra.left - rb.left) - (rb.width - ra.width) / 2, behavior: reduzir() ? 'auto' : 'smooth' });
    navSep = null;
  };
  window.addEventListener('hashchange', () => { if (navSep) setTimeout(() => reporSeparador(0), 0); });
  // separadores feitos sem mudar o endereço (Configuração, Sincronização, Formação): o separador escolhido fica à vista
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('#conteudo .cf-tabs a, #conteudo .separadores a[data-cf], #conteudo .separadores a[data-sy]');
    if (!a) return; const barra = a.parentElement;
    setTimeout(() => { const rb = barra.getBoundingClientRect(), ra = a.getBoundingClientRect(); if (ra.left < rb.left || ra.right > rb.right) barra.scrollTo({ left: barra.scrollLeft + (ra.left - rb.left) - (rb.width - ra.width) / 2, behavior: reduzir() ? 'auto' : 'smooth' }); }, 30);
  });

  /* ---------------- 3. Reciclagem: pré-visualizar antes de decidir ---------------- */
  const NOMES_CAMPO = { nome: 'Nome', titulo: 'Título', numero: 'Número', data: 'Data', hora: 'Hora', ano: 'Ano', funcionarioNome: 'Funcionário', modelo: 'Modelo', serie: 'Série', tipo: 'Tipo', categoria: 'Categoria', inicio: 'Início', fim: 'Fim', dias: 'Dias', motivo: 'Motivo', estado: 'Estado', nomeOriginal: 'Nome do ficheiro', tamanho: 'Tamanho', criadoEm: 'Criado em', criadoPor: 'Criado por', actualizadoEm: 'Actualizado em', actualizadoPor: 'Actualizado por', final: 'Classificação final', assunto: 'Assunto', descricao: 'Descrição', observacoes: 'Observações', carreira: 'Carreira', funcao: 'Função', local: 'Local', unidade: 'Unidade', nuit: 'NUIT', bi: 'BI', telefone: 'Telefone', email: 'E-mail', utilizador: 'Utilizador', perfil: 'Perfil', despacho: 'Despacho', entidade: 'Entidade', origem: 'Origem', destino: 'Destino', horas: 'Horas', instituicao: 'Instituição', curso: 'Curso' };
  const ESCONDER = /^(id|rev|html|hash|salt|iteracoes|token|chave|sal|_.*|mudarSenha|senhaDefinidaPor|funcionarioId|anexoOrigem|ficheiro|sha|hmac)$/i;
  const valorLegivel = (k, v) => { if (typeof v === 'boolean') return v ? 'Sim' : 'Não'; const s = String(v); if (/^\d{4}-\d{2}-\d{2}T/.test(s) && R.fdh) return R.fdh(s); if (/^\d{4}-\d{2}-\d{2}$/.test(s) && R.fd) return R.fd(s); if (k === 'tamanho' && +s > 0) return (+s / 1024 > 1024 ? R.num(+s / 1048576, 1) + ' MB' : R.num(+s / 1024, 0) + ' KB'); return s; };
  const rotulo = k => NOMES_CAMPO[k] || k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
  R.envolverRota && R.envolverRota('/reciclagem', function (el) {
    const t = el.querySelector('#t-rec'); if (!t || t._v2180) return; t._v2180 = true;
    t.addEventListener('click', async e => {
      const b = e.target.closest('button[data-ver]'); if (!b) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const [colecao, id, data] = b.dataset.ver.split('|');
      let det = null; try { det = await R.api('/api/reciclagem/detalhe', { method: 'POST', corpo: { colecao, id, data } }); } catch (er) { return R.aviso(er.message, 'erro'); }
      const reg = (det && det.registo) || {};
      const campos = Object.entries(reg).filter(([k, v]) => v != null && v !== '' && typeof v !== 'object' && !ESCONDER.test(k)).slice(0, 40);
      const temDoc = typeof reg.html === 'string' && reg.html.length > 20;
      const temFic = !!reg.ficheiro;
      const r = await R.modal({ titulo: 'Ver antes de decidir', largura: 'largo',
        corpo: `<p class="mudo" style="margin-top:0">Eliminado em ${R.esc(R.fdh ? R.fdh(det.data) : det.data)} por <b>${R.esc(det.utilizador || '')}</b>. Veja o conteúdo e decida: repor, eliminar definitivamente, ou deixar ficar (sai sozinho ao fim de 30 dias).</p>
          ${temDoc ? `<div class="rec-previa"><div class="rec-papel">${R.sanitizarHTML ? R.sanitizarHTML(reg.html) : R.esc(reg.html)}</div></div>` : ''}
          ${temFic ? `<p><button type="button" class="btn" id="rec-fic">${R.ic('eye', 'p')} Abrir o Ficheiro «${R.esc(reg.nomeOriginal || reg.ficheiro)}»</button></p>` : ''}
          <table class="tab"><tbody>${campos.map(([k, v]) => `<tr><th style="width:34%">${R.esc(rotulo(k))}</th><td>${R.esc(valorLegivel(k, v).slice(0, 400))}</td></tr>`).join('')}</tbody></table>`,
        aoAbrir: m => { const bf = m.querySelector('#rec-fic'); if (bf) { const url = '/api/reciclagem/ficheiro?' + new URLSearchParams({ colecao, id, data: det.data || data }).toString(); bf.onclick = () => R.verFicheiro(url, reg.nomeOriginal || reg.ficheiro); setTimeout(() => bf.click(), 120); } }, // 2.20.0 (5.1): abre logo o próprio ficheiro (o «/anexos/» só serve registos vivos)
        botoes: [{ l: 'Fechar', v: null }].concat(R.ehMaximo && R.ehMaximo() ? [{ l: 'Eliminar Definitivamente', cls: 'perigo', v: 'elim' }] : []).concat([{ l: 'Repor', cls: 'prim', v: 'rep' }]) });
      const alvo = r === 'rep' ? t.querySelector(`button[data-rep="${CSS.escape(b.dataset.ver)}"]`) : r === 'elim' ? t.querySelector(`button[data-elim="${CSS.escape(b.dataset.ver)}"]`) : null;
      if (alvo) alvo.click();
    }, true);
  });

  /* ---------------- 4. Sincronização › Estado: ensaio do envio de e-mails ---------------- */
  R.envolverRota && R.envolverRota('/sincronizacao', function (el) {
    if (window.SGRH_WEB || !R.pode('admin') || el.querySelector('#em-teste')) return;
    const alvo = el.querySelector('#sy-tab-estado') || el;
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'em-teste';
    c.innerHTML = `<h3>${R.ic('mail', 'p')} E-mails do Sistema</h3>
      <p class="mudo" style="margin-top:0">Os códigos do Portal do Funcionário, os pedidos de reposição da palavra-passe e os avisos saem pelo script da nuvem, com o e-mail de notificações do script. Se alguém diz que não recebe, faça um ensaio: a resposta diz a causa exacta.</p>
      <div class="form"><div class="campo w4"><label for="em-para">Enviar o ensaio para</label><input id="em-para" type="email" placeholder="o e-mail do seu perfil"></div></div>
      <div class="accoes" style="justify-content:flex-start"><button class="btn prim" id="em-ir">${R.ic('send', 'p')} Enviar um E-mail de Ensaio</button></div>
      <div id="em-res" aria-live="polite"></div>`;
    alvo.appendChild(c);
    c.querySelector('#em-ir').onclick = async () => {
      const b = c.querySelector('#em-ir'); b.disabled = true; const res = c.querySelector('#em-res');
      res.innerHTML = `<div class="caixa-info">${R.ic('loader', 'roda')} A enviar…</div>`;
      try {
        const o = await R.api('/api/sync/email-teste', { method: 'POST', corpo: { para: c.querySelector('#em-para').value.trim() } });
        res.innerHTML = o.ok ? `<div class="caixa-info ok">${R.ic('circle-check', 'p')} Enviado${o.para ? ' para <b>' + R.esc(o.para) + '</b>' : ' para o e-mail de notificações'}. Veja a caixa de entrada e o lixo electrónico.${o.quota != null ? ' Ainda pode enviar ' + R.esc(o.quota) + ' e-mails hoje.' : ''}</div>`
          : `<div class="caixa-info aviso">${R.ic('triangle-alert', 'p')} Não seguiu: ${R.esc(o.erro || 'erro desconhecido')}</div>`;
      } catch (e) { res.innerHTML = `<div class="caixa-info aviso">${R.esc(e.message)}</div>`; }
      b.disabled = false;
    };
  });

  /* ---------------- 5. caixa de anexos mais clara ---------------- */
  const melhorarCaixas = raiz => {
    (raiz || document).querySelectorAll('.zona-anexos:not([data-v2180]), .anexo-zona:not([data-v2180])').forEach(z => { z.dataset.v2180 = '1'; z.classList.add('zona-anexos-v2'); });
  };
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches && (n.matches('.zona-anexos,.anexo-zona') || n.querySelector('.zona-anexos,.anexo-zona')))) melhorarCaixas(n.parentNode || n); }).observe(document.documentElement, { childList: true, subtree: true });
})();

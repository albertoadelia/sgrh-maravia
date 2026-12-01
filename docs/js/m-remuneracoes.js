/* SGRH-Marávia 2.13 – Remunerações a partir dos recibos de salário do Portal FAE
   Lê os recibos em PDF («Recibo De Pagamento de Salário»), guarda abonos e descontos por mês (colecção
   reservada «remuneracoes»: só o Administrador máximo e quem tiver o acesso «Remunerações») e gera em Word
   a Declaração de Rendimento, a Declaração para Créditos Bancários, os Detalhes de Abonos e Descontos e a
   Evolução Salarial. O recibo é também a folha de salário de cada funcionário. */
'use strict';

/* ---------------- leitura do recibo (pdf.js com posições: abonos à esquerda, descontos à direita) ---------------- */
R.lerReciboFAE = async function (ficheiro) {
  await R.carregarPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await ficheiro.arrayBuffer()) }).promise;
  const recibos = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const pg = await pdf.getPage(p); const tc = await pg.getTextContent();
    const its = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: Math.round(i.transform[5]) }));
    const texto = its.map(i => i.s).join(' ');
    if (!/Recibo\s+De\s+Pagamento\s+de\s+Sal[áa]rio/i.test(texto)) continue;
    // linhas por y (tolerância de 2 pt)
    const linhas = []; its.sort((a, b) => b.y - a.y || a.x - b.x).forEach(i => { const l = linhas.find(l => Math.abs(l.y - i.y) <= 2); if (l) l.its.push(i); else linhas.push({ y: i.y, its: [i] }); });
    linhas.forEach(l => l.its.sort((a, b) => a.x - b.x));
    const hdrDesc = its.find(i => /^Descontos$/i.test(i.s)); const xDesc = hdrDesc ? hdrDesc.x - 4 : 300;
    const r = { abonos: [], descontos: [] };
    const depois = (re) => { const i = its.findIndex(x => re.test(x.s)); if (i < 0) return ''; const m = re.exec(its[i].s); const resto = its[i].s.replace(re, '').trim(); return resto || (its[i + 1] ? its[i + 1].s : ''); };
    r.nuit = (/NUIT\s*:?\s*(\d{9})/.exec(texto) || [])[1] || '';
    r.nome = (/Nome:\s*([A-ZÀ-Ü][A-ZÀ-Ü' .-]+?)(?=\s+NIB|\s+Org|\s*$)/.exec(texto) || [])[1] || depois(/^Nome:/);
    r.nib = (/NIB:?\s*(\d{15,25})/.exec(texto) || [])[1] || '';
    const org = /Org[âa]nico:\s*(\d{2}[A-Z]\d{6})\s*-\s*(.+?)(?=\s+Detalhes|\s{2,}|$)/.exec(texto); r.organico = org ? org[1] : ''; r.unidadeFolha = org ? org[2].trim() : '';
    const am = /(\d{4})\/(\d{1,2})(?!\d)/.exec(texto.slice(texto.search(/Ano\/M[êe]s/i)) || ''); r.mes = am ? am[1] + '-' + am[2].padStart(2, '0') : '';
    const dp = /(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}:\d{2})/.exec(texto); r.dataPagamento = dp ? `${dp[3]}-${dp[2]}-${dp[1]}` : '';
    r.ordem = (/([0-9]{4}[A-Z0-9]{6,}OP[0-9]+)/.exec(texto) || [])[1] || '';
    linhas.forEach(l => {
      const esq = l.its.filter(i => i.x < xDesc).map(i => i.s).join(' '), dir = l.its.filter(i => i.x >= xDesc).map(i => i.s).join(' ');
      [[esq, 'abonos'], [dir, 'descontos']].forEach(([t, k]) => { const m = /^(\d{3})\s*-\s*(.+?)\s+(-?[\d.]+,\d\d)$/.exec(t.trim()); if (m) r[k].push({ codigo: m[1], descricao: m[2].trim(), valor: R.numPt(m[3]) }); });
    });
    const tot = (re) => { const m = re.exec(texto); return m ? R.numPt(m[1]) : null; };
    r.totalAbonos = tot(/Total Abonos:?\s*([\d.]+,\d\d)/); r.totalDescontos = tot(/Total Descontos:?\s*([\d.]+,\d\d)/); r.liquido = tot(/Sal[áa]rio L[íi]quido:?\s*(-?[\d.]+,\d\d)/);
    if (r.totalAbonos == null) r.totalAbonos = Math.round(100 * r.abonos.reduce((s, a) => s + a.valor, 0)) / 100;
    if (r.totalDescontos == null) r.totalDescontos = Math.round(100 * r.descontos.reduce((s, a) => s + a.valor, 0)) / 100;
    if (r.liquido == null) r.liquido = Math.round(100 * (r.totalAbonos - r.totalDescontos)) / 100;
    r.descontosBancarios = Math.round(100 * r.descontos.filter(d => R.BANCOS_FOLHA.includes(d.codigo)).reduce((s, d) => s + d.valor, 0)) / 100;
    r.vencimentoBase = (r.abonos.find(a => ['801', '101'].includes(a.codigo)) || {}).valor || null;
    const somaA = Math.round(100 * r.abonos.reduce((s, a) => s + a.valor, 0)) / 100, somaD = Math.round(100 * r.descontos.reduce((s, a) => s + a.valor, 0)) / 100;
    r.conferido = Math.abs(somaA - r.totalAbonos) < 0.02 && Math.abs(somaD - r.totalDescontos) < 0.02;
    r.ficheiro = ficheiro.name;
    if (!r.mes) throw new Error(ficheiro.name + ': não foi possível ler o ano e o mês da folha.');
    recibos.push(r);
  }
  if (!recibos.length) throw new Error(ficheiro.name + ': não parece um recibo de pagamento de salário do Portal FAE.');
  return recibos;
};

/* ---------------- valores por extenso (meticais) ---------------- */
R.porExtenso = function (n) {
  const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezasseis', 'dezassete', 'dezoito', 'dezanove'];
  const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const ate999 = x => { if (x === 100) return 'cem'; const c = Math.floor(x / 100), r = x % 100; const p = []; if (c) p.push(C[c]); if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : '')); return p.join(' e '); };
  // regra: «e» antes do último grupo só se este for menor que 100 ou centenas certas (mil e um; mil quinhentos e três)
  const inteiro = x => { if (x === 0) return 'zero'; const g = [[1e9, 'mil milhões', 'mil milhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']]; const partes = []; let r = x; g.forEach(([v, s, pl]) => { const q = Math.floor(r / v); if (q) { partes.push(v === 1e3 && q === 1 ? 'mil' : ate999(q) + ' ' + (q === 1 ? s : pl)); r %= v; } }); const resto = r; if (r) partes.push(ate999(r)); if (partes.length === 1) return partes[0]; const ult = partes.pop(); return partes.join(' ') + ((resto && (resto < 100 || resto % 100 === 0)) || (!resto) ? ' e ' : ' ') + ult; };
  const v = Math.round(Math.abs(+n || 0) * 100), mt = Math.floor(v / 100), ct = v % 100;
  let t = inteiro(mt) + (mt === 1 ? ' metical' : mt >= 1e6 && mt % 1e6 === 0 ? ' de meticais' : ' meticais');
  if (ct) t += ' e ' + inteiro(ct) + (ct === 1 ? ' centavo' : ' centavos');
  return t;
};
R.mesExtenso = m => { const [a, x] = String(m || '').split('-'); return x ? R.MESES[+x - 1] + ' de ' + a : m; };

/* ---------------- página ---------------- */
R.rota('/remuneracoes', function (el) {
  if (!R.pode('remuneracoes')) { el.innerHTML = R.cabPagina('Remunerações', 'Recibos de salário.') + `<div class="caixa-info aviso">${R.ic('lock-keyhole')} Área reservada: só o Administrador máximo e quem tiver o acesso «Remunerações» vêem os recibos de salário. Os totais agregados aparecem em Folhas de Salários.</div>`; return; }
  const st = R.estado.rem = R.estado.rem || { f: '', leitura: null };
  const recs = (R.dados.remuneracoes || []).slice().sort((a, b) => String(b.mes).localeCompare(String(a.mes)));
  const porF = {}; recs.forEach(r => (porF[r.funcionarioId] = porF[r.funcionarioId] || []).push(r));
  const nome = id => (R.porId('funcionarios', id) || {}).nome || '(ficha não encontrada)';
  el.innerHTML = R.cabPagina('Remunerações', 'Recibos de pagamento de salário do Portal FAE: abonos, descontos, líquido e evolução salarial de cada funcionário. O recibo serve de folha de salário individual.', '') +
    `<div class="grelha g3"><div class="cartao"><h3>${R.ic('upload')} Carregar Recibos</h3><input type="file" id="rm-f" accept=".pdf,.zip" multiple><button class="btn prim" id="rm-ler" style="margin-top:10px">Ler os Recibos</button><p class="mudo">Um ou vários PDF (ou um .zip) de qualquer mês. Cada recibo é associado à ficha pelo NUIT ou pelo nome.</p></div>
     <div class="kpi"><span class="rot">Recibos registados</span><span class="val">${recs.length}</span><span class="sub">${Object.keys(porF).length} funcionários · ${R.uniq(recs.map(r => r.mes)).length} meses</span></div>
     <div class="kpi"><span class="rot">Último mês</span><span class="val">${R.esc(R.mesExtenso(recs[0] && recs[0].mes) || '—')}</span><span class="sub">${recs[0] ? R.mt(recs.filter(r => r.mes === recs[0].mes).reduce((s, r) => s + (+r.liquido || 0), 0)) + ' líquido' : ''}</span></div></div>
     <div id="rm-leit"></div>
     <div class="cartao" style="margin-top:16px"><h3>Funcionários com Recibos</h3><div id="rm-t"></div></div>`;
  R.tabela(R.$('#rm-t'), {
    linhas: Object.entries(porF).map(([id, l]) => ({ id, nome: nome(id), n: l.length, ult: l[0].mes, liquido: l[0].liquido, bruto: l[0].totalAbonos, banc: l[0].descontosBancarios })), nomeExport: 'Remuneracoes',
    cols: [{ l: 'Nome', k: 'nome' }, { l: 'Recibos', k: 'n', num: true }, { l: 'Último mês', k: 'ult' }, { l: 'Bruto', v: x => x.bruto, f: x => R.mt(x.bruto), num: true }, { l: 'Descontos bancários', v: x => x.banc, f: x => R.mt(x.banc), num: true }, { l: 'Líquido', v: x => x.liquido, f: x => R.mt(x.liquido), num: true }],
    aoClicar: id => R.irPara('#/remuneracoes/' + id)
  });
  R.zonaLargar && R.zonaLargar(R.$('#rm-f').closest('.cartao'), fs => { R._recibosLargados = fs; R.$('#rm-ler').click(); }, 'Largue aqui os recibos em PDF');
  R.$('#rm-ler').onclick = async () => {
    const fs0 = R._recibosLargados || Array.from(R.$('#rm-f').files); R._recibosLargados = null; if (!fs0.length) return R.aviso('Escolha os recibos em PDF.', 'erro');
    const box = R.$('#rm-leit'); box.innerHTML = '<div class="vazio">A ler os recibos…</div>';
    try {
      const fs = [];
      for (const f of fs0) { if (/\.zip$/i.test(f.name)) { const z = await JSZip.loadAsync(await f.arrayBuffer()); for (const e of Object.values(z.files)) if (!e.dir && /\.pdf$/i.test(e.name)) fs.push(new File([await e.async('blob')], e.name.split('/').pop(), { type: 'application/pdf' })); } else fs.push(f); }
      let L = [], erros = [];
      for (const f of fs) { try { L = L.concat(await R.lerReciboFAE(f)); } catch (e) { erros.push(e.message); } }
      if (!L.length) throw new Error(erros.join(' · ') || 'Nenhum recibo lido.');
      const porMes = {}; L.forEach(l => (porMes[l.mes] = porMes[l.mes] || []).push(l)); // a mesma pessoa pode ter vários meses
      const C = Object.values(porMes).flatMap(g => R.corresponderFolha(g));
      box.innerHTML = `<div class="cartao" style="margin-top:16px"><h3>Recibos Lidos – ${C.length}</h3>${erros.length ? `<div class="caixa-info aviso">${R.esc(erros.join(' · '))}</div>` : ''}<div id="rm-lt"></div><div class="accoes" style="margin-top:10px"><button class="btn prim" id="rm-grav">${R.ic('check')} Gravar os Recibos Associados</button></div></div>`;
      R.tabela(R.$('#rm-lt'), { linhas: C.map((l, k) => Object.assign(l, { id: 'R' + k })), exportar: false, cols: [{ l: 'Mês', k: 'mes' }, { l: 'Nome no recibo', k: 'nome' }, { l: 'Ficha', f: l => l.f ? R.esc(l.f.nome) : '<span class="etiqueta lar">sem correspondência</span>', v: l => l.f ? l.f.nome : '' }, { l: 'Bruto', f: l => R.mt(l.totalAbonos), v: l => l.totalAbonos, num: true }, { l: 'Descontos', f: l => R.mt(l.totalDescontos), v: l => l.totalDescontos, num: true }, { l: 'Líquido', f: l => R.mt(l.liquido), v: l => l.liquido, num: true }, { l: 'Conferido', f: l => l.conferido ? '✔' : '<span class="etiqueta lar">rever</span>' }] });
      R.$('#rm-grav').onclick = async () => {
        const docs = C.filter(l => l.f).map(l => { const ant = (R.dados.remuneracoes || []).find(x => x.funcionarioId === l.f.id && x.mes === l.mes); const d = Object.assign({}, ant || {}, { funcionarioId: l.f.id, mes: l.mes, dataPagamento: l.dataPagamento, ordem: l.ordem, nuit: l.nuit, nib: l.nib, organico: l.organico, unidadeFolha: l.unidadeFolha, abonos: l.abonos, descontos: l.descontos, totalAbonos: l.totalAbonos, totalDescontos: l.totalDescontos, liquido: l.liquido, descontosBancarios: l.descontosBancarios, vencimentoBase: l.vencimentoBase, conferido: l.conferido, ficheiro: l.ficheiro }); return d; });
        if (!docs.length) return R.aviso('Nenhum recibo tem ficha associada.', 'erro');
        try {
          await R.gravar('remuneracoes', docs, true);
          // o recibo mais recente de cada funcionário passa a ser a sua folha de salário
          const ult = {}; docs.forEach(d => { if (!ult[d.funcionarioId] || d.mes > ult[d.funcionarioId].mes) ult[d.funcionarioId] = d; });
          const fsAct = Object.values(ult).map(d => { const f = R.porId('funcionarios', d.funcionarioId); if (!f || (f.folhaSalario && f.folhaSalario.mes > d.mes)) return null; const o = Object.assign({}, f, { folhaSalario: { mes: d.mes, organico: d.organico, unidadeFolha: d.unidadeFolha, vencimentoBase: d.vencimentoBase, totalAbonos: d.totalAbonos, totalDescontos: d.totalDescontos, liquido: d.liquido, abonos: d.abonos, descontos: d.descontos, descontosBancarios: d.descontosBancarios, origem: 'Recibo de salário' } }); if (!o.nuit && d.nuit) o.nuit = d.nuit; return o; }).filter(Boolean);
          if (fsAct.length) await R.gravar('funcionarios', fsAct, true);
          R.aviso(docs.length + ' recibos gravados.', 'ok'); R.encaminhar();
        } catch (e) { R.erro(e); }
      };
    } catch (e) { box.innerHTML = `<div class="caixa-info aviso">${R.esc(e.message || e)}</div>`; }
  };
});

R.rota('/remuneracoes/:id', function (el, id) {
  if (!R.pode('remuneracoes')) return R.irPara('#/remuneracoes');
  const f = R.porId('funcionarios', id); if (!f) { el.innerHTML = '<div class="vazio">Ficha não encontrada.</div>'; return; }
  const l = (R.dados.remuneracoes || []).filter(r => r.funcionarioId === id).sort((a, b) => String(a.mes).localeCompare(String(b.mes)));
  const ult = l[l.length - 1] || {};
  el.innerHTML = R.cabPagina('Remunerações – ' + f.nome, `${R.esc(f.carreira || '')} · NUIT ${R.esc(f.nuit || ult.nuit || '')}`, `<button class="btn" data-d="rend">${R.ic('file-text')} Declaração de Rendimento</button><button class="btn" data-d="cred">${R.ic('landmark')} Declaração para Crédito Bancário</button><button class="btn" data-d="det">${R.ic('list')} Detalhes de Abonos e Descontos</button><button class="btn" data-d="evo">${R.ic('trending-up')} Evolução Salarial</button>`, [['#/remuneracoes', 'Remunerações']]) +
    `<div class="grelha g4"><div class="kpi"><span class="rot">Último mês</span><span class="val">${R.esc(R.mesExtenso(ult.mes) || '—')}</span></div><div class="kpi"><span class="rot">Bruto</span><span class="val">${R.mt(ult.totalAbonos)}</span></div><div class="kpi"><span class="rot">Descontos</span><span class="val">${R.mt(ult.totalDescontos)}</span><span class="sub">bancários: ${R.mt(ult.descontosBancarios)}</span></div><div class="kpi"><span class="rot">Líquido</span><span class="val">${R.mt(ult.liquido)}</span><span class="sub">${R.pct(ult.liquido, ult.totalAbonos)} do bruto</span></div></div>
    <div class="grelha g2" style="margin-top:16px"><div class="cartao"><h3>Evolução do Salário</h3><canvas id="rm-g" height="220"></canvas></div><div class="cartao"><h3>Conferência com a Tabela Salarial Única</h3>${R.conferirTSU(f, ult)}</div></div>
    <div class="cartao" style="margin-top:16px"><h3>Recibos</h3><div id="rm-r"></div></div>`;
  R.tabela(R.$('#rm-r'), { linhas: l.slice().reverse(), nomeExport: 'Recibos ' + f.nome, cols: [{ l: 'Mês', k: 'mes' }, { l: 'Pago em', f: r => R.fd(r.dataPagamento), v: r => r.dataPagamento }, { l: 'Vencimento base', f: r => R.mt(r.vencimentoBase), v: r => r.vencimentoBase, num: true }, { l: 'Bruto', f: r => R.mt(r.totalAbonos), v: r => r.totalAbonos, num: true }, { l: 'Descontos', f: r => R.mt(r.totalDescontos), v: r => r.totalDescontos, num: true }, { l: 'Bancários', f: r => R.mt(r.descontosBancarios), v: r => r.descontosBancarios, num: true }, { l: 'Líquido', f: r => R.mt(r.liquido), v: r => r.liquido, num: true }],
    aoClicar: rid => { const r = R.porId('remuneracoes', rid); if (r) R.modal({ titulo: 'Recibo de ' + R.mesExtenso(r.mes), largura: 'largo', corpo: R.htmlDetalheRecibo(r), botoes: [{ l: 'Fechar', v: null }, R.pode('editar') ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (await R.confirmar('Eliminar este recibo?')) { await R.eliminar('remuneracoes', r.id); R.encaminhar(); return 'x'; } return false; } } : null].filter(Boolean) }); } });
  if (window.Chart && l.length) new Chart(R.$('#rm-g'), { type: 'line', data: { labels: l.map(r => r.mes), datasets: [{ label: 'Bruto', data: l.map(r => r.totalAbonos), borderColor: '#0d4a36', tension: .2 }, { label: 'Líquido', data: l.map(r => r.liquido), borderColor: '#c58b00', tension: .2 }] }, options: { plugins: { legend: { position: 'bottom' } } } });
  R.$$('[data-d]').forEach(b => b.onclick = () => R.docRemuneracao(b.dataset.d, f, l));
});

R.htmlDetalheRecibo = r => {
  const n = Math.max(r.abonos.length, r.descontos.length); let lin = '';
  for (let i = 0; i < n; i++) { const a = r.abonos[i], d = r.descontos[i]; lin += `<tr><td>${a ? R.esc(a.codigo + ' – ' + a.descricao) : ''}</td><td class="num">${a ? R.mt(a.valor) : ''}</td><td>${d ? R.esc(d.codigo + ' – ' + d.descricao) : ''}</td><td class="num">${d ? R.mt(d.valor) : ''}</td></tr>`; }
  return `<table class="tab"><thead><tr><th>Abonos</th><th class="num">Valor</th><th>Descontos</th><th class="num">Valor</th></tr></thead><tbody>${lin}<tr><td><b>Total Abonos</b></td><td class="num"><b>${R.mt(r.totalAbonos)}</b></td><td><b>Total Descontos</b></td><td class="num"><b>${R.mt(r.totalDescontos)}</b></td></tr></tbody></table><p><b>Salário líquido: ${R.mt(r.liquido)}</b></p>`;
};

/* Confere o vencimento do recibo com a TSU (Decreto n.º 1/2023) para a carreira, classe e escalão da ficha */
R.conferirTSU = function (f, r) {
  if (!r || !r.vencimentoBase) return '<p class="mudo">Sem recibo.</p>';
  const esperado = f.nivelTSU && f.escalaoTSU ? R.salario(f.nivelTSU, f.escalaoTSU) : 0;
  if (!esperado) return `<p>Vencimento no recibo: <b>${R.mt(r.vencimentoBase)}</b>.</p><p class="mudo">Complete o nível e o escalão da TSU na ficha para comparar com a TSU (Decreto n.º 1/2023).</p>`;
  const dif = Math.round(100 * (r.vencimentoBase - esperado)) / 100;
  return `<table class="tab"><tbody><tr><td>Vencimento no recibo</td><td class="num"><b>${R.mt(r.vencimentoBase)}</b></td></tr><tr><td>Vencimento da TSU (Decreto n.º 1/2023) – nível ${R.esc(f.nivelTSU)}, escalão ${R.esc(f.escalaoTSU)}</td><td class="num">${R.mt(esperado)}</td></tr><tr><td>Diferença</td><td class="num">${dif ? `<span class="etiqueta lar">${R.mt(dif)}</span>` : '<span class="etiqueta verde">confere</span>'}</td></tr></tbody></table>`;
};

/* ---------------- documentos em Word ---------------- */
R.docRemuneracao = async function (tipo, f, l) {
  if (!l.length) return R.aviso('Este funcionário ainda não tem recibos.', 'erro');
  const i = R.cfg.instituicao || {}; const ult = l[l.length - 1];
  const un = (R.porId('unidades', f.unidadeId) || {}).nome || ult.unidadeFolha || '';
  const id = `${R.esc(f.nome)}, ${R.esc(f.carreira || 'funcionário')}${f.nivelTSU ? ', nível ' + R.esc(f.nivelTSU) : ''}${f.escalaoTSU ? ', escalão ' + R.esc(f.escalaoTSU) : ''}, portador do NUIT ${R.esc(f.nuit || ult.nuit || '')}, afecto ${un ? 'à unidade ' + R.esc(un) : 'a este Serviço Distrital'}`;
  const ass = R.assinaturaDir ? R.assinaturaDir(i) : '';
  const local = `<p style="text-align:center;margin-top:20px">${R.esc(i.localidade || 'Marávia')}, ${R.extenso(R.hoje())}</p>`;
  let tit = '', corpo = '';
  if (tipo === 'rend') {
    const u3 = l.slice(-3); const med = u3.reduce((s, r) => s + r.totalAbonos, 0) / u3.length, medL = u3.reduce((s, r) => s + r.liquido, 0) / u3.length;
    tit = 'Declaração de Rendimento';
    corpo = `<p style="text-align:justify">Para os devidos efeitos, declara-se que ${id}, aufere mensalmente, segundo o recibo de pagamento de salário de ${R.mesExtenso(ult.mes)}, o vencimento ilíquido de <b>${R.mt(ult.totalAbonos)}</b> (${R.porExtenso(ult.totalAbonos)}), a que correspondem descontos de ${R.mt(ult.totalDescontos)} e o salário líquido de <b>${R.mt(ult.liquido)}</b> (${R.porExtenso(ult.liquido)}).</p>
      <p style="text-align:justify">A média dos últimos ${u3.length} meses (${u3.map(r => R.mesExtenso(r.mes)).join(', ')}) é de ${R.mt(med)} ilíquidos e ${R.mt(medL)} líquidos.</p>
      <p style="text-align:justify">Por ser verdade e ter sido solicitada, passa-se a presente declaração, que vai assinada e autenticada com o carimbo a óleo em uso neste Serviço.</p>`;
  } else if (tipo === 'cred') {
    const margem = Math.max(0, Math.round(100 * (ult.totalAbonos / 3 - (ult.descontosBancarios || 0))) / 100);
    tit = 'Declaração para Efeitos de Crédito Bancário';
    corpo = `<p style="text-align:justify">Para efeitos de crédito bancário, declara-se que ${id}, é funcionário do Aparelho do Estado e recebe o salário através da conta com o NIB ${R.esc(ult.nib || '—')}.</p>
      <table class="tab"><tbody><tr><td>Mês de referência</td><td class="num">${R.mesExtenso(ult.mes)}</td></tr><tr><td>Vencimento ilíquido</td><td class="num">${R.mt(ult.totalAbonos)}</td></tr><tr><td>Descontos legais e sociais</td><td class="num">${R.mt(ult.totalDescontos - (ult.descontosBancarios || 0))}</td></tr><tr><td>Descontos bancários em curso</td><td class="num">${R.mt(ult.descontosBancarios)}</td></tr><tr><td>Salário líquido</td><td class="num"><b>${R.mt(ult.liquido)}</b></td></tr><tr><td>Margem para novos descontos (um terço do vencimento ilíquido, deduzidos os bancários em curso)</td><td class="num"><b>${R.mt(margem)}</b></td></tr></tbody></table>
      ${ult.descontos.filter(d => R.BANCOS_FOLHA.includes(d.codigo)).length ? `<p style="text-align:justify">Créditos com desconto em folha: ${ult.descontos.filter(d => R.BANCOS_FOLHA.includes(d.codigo)).map(d => R.esc(d.descricao) + ' (' + R.mt(d.valor) + ')').join('; ')}.</p>` : '<p>Não tem descontos bancários em folha.</p>'}
      <p style="text-align:justify">Por ser verdade e ter sido solicitada, passa-se a presente declaração, que vai assinada e autenticada com o carimbo a óleo em uso neste Serviço.</p>`;
  } else if (tipo === 'det') {
    tit = 'Detalhes de Abonos e Descontos';
    corpo = `<p>${id}.</p>` + l.slice().reverse().map(r => `<h3>${R.mesExtenso(r.mes)}</h3>${R.htmlDetalheRecibo(r)}`).join('');
  } else {
    tit = 'Evolução Salarial';
    const pri = l[0];
    corpo = `<p style="text-align:justify">${id}. Entre ${R.mesExtenso(pri.mes)} e ${R.mesExtenso(ult.mes)}, o vencimento ilíquido passou de ${R.mt(pri.totalAbonos)} para ${R.mt(ult.totalAbonos)} (${R.pct(ult.totalAbonos - pri.totalAbonos, pri.totalAbonos)}) e o líquido de ${R.mt(pri.liquido)} para ${R.mt(ult.liquido)}.</p>
      <table class="tab"><thead><tr><th>Mês</th><th class="num">Vencimento base</th><th class="num">Bruto</th><th class="num">Descontos</th><th class="num">Bancários</th><th class="num">Líquido</th><th class="num">Variação do bruto</th></tr></thead><tbody>${l.map((r, k) => `<tr><td>${R.mesExtenso(r.mes)}</td><td class="num">${R.mt(r.vencimentoBase)}</td><td class="num">${R.mt(r.totalAbonos)}</td><td class="num">${R.mt(r.totalDescontos)}</td><td class="num">${R.mt(r.descontosBancarios)}</td><td class="num">${R.mt(r.liquido)}</td><td class="num">${k ? R.mt(r.totalAbonos - l[k - 1].totalAbonos) : '—'}</td></tr>`).join('')}</tbody></table>`;
  }
  const html = `<div class="doc">${R.cabecalhoDoc(tit.toUpperCase())}${corpo}${tipo === 'rend' || tipo === 'cred' ? local + ass : `<p class="peq" style="margin-top:16px">Fonte: recibos de pagamento de salário (Portal FAE). Documento reservado.</p>`}</div>`;
  R.registarAuditoria('emitir', 'Remunerações (reservado): ' + tit + ' – ' + f.nome);
  await R.baixarWord(tit + ' - ' + f.nome, html, tit + ' – ' + f.nome, { assunto: tit, palavras: 'remunerações; recibo de salário; ' + tit.toLowerCase(), categoria: 'Remunerações (reservado)', comentarios: 'Gerado a partir dos recibos de salário do Portal FAE.' });
};

/* ---------------- 2.13: extrair dados de um documento para a ficha (no próprio computador, com confirmação) ----------------
   Reconhece o Comprovativo de Contagem de Tempo (SNGRHE), o Recibo de Salário (Portal FAE), a folha do e-CAF,
   o BI e a nomeação/despacho quando o PDF ou o Word têm texto. Nada sai do computador: os dados pessoais
   não são enviados ao assistente. Cada campo proposto é confirmado antes de gravar. */
R.textoDeFicheiro = async function (blob, nome) {
  const ext = R.extensao(nome); const buf = await blob.arrayBuffer();
  if (ext === 'pdf') { await R.carregarPdfJs(); const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise; return (await R.linhasPdf(pdf)).join('\n'); }
  if (ext === 'docx') { const d = document.createElement('div'); d.innerHTML = await R.docxParaHTML(buf); return d.innerText; }
  if (['xlsx', 'xls', 'ods', 'csv'].includes(ext) && window.XLSX) { const wb = XLSX.read(buf, { type: 'array' }); return wb.SheetNames.map(n => XLSX.utils.sheet_to_csv(wb.Sheets[n])).join('\n'); }
  if (['txt', 'md'].includes(ext)) return new TextDecoder().decode(buf);
  throw new Error('Este tipo de ficheiro não tem texto que se possa ler (as imagens digitalizadas precisam de ser passadas a PDF com texto).');
};
R.extrairDadosFicha = function (t) {
  const d = {}, iso = s => { const m = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/.exec(s || ''); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
  const MES = { janeiro: 1, fevereiro: 2, março: 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
  const isoExt = s => { const m = /(\d{1,2})\s+de\s+([a-zç]+)\s+de\s+(\d{4})/i.exec(s || ''); return m && MES[m[2].toLowerCase()] ? `${m[3]}-${String(MES[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
  const g = re => { const m = re.exec(t); return m ? m[1].trim() : ''; };
  const T = String(t || '').replace(/\r/g, '');
  d.nuit = g(/NUIT\s*:?\s*(\d{9})\b/); d.nib = g(/NIB\s*:?\s*(\d{15,25})/);
  const nome = g(/Nome\s*(?:completo)?\s*:\s*([A-ZÀ-Ü][A-Za-zÀ-ü' .-]{5,80}?)(?:\s{2,}|\n|\s+(?:Classe|NIB|Org|Escal|Data))/); if (nome) d.nome = nome;
  const nasc = g(/Data\s+de\s+(?:Nascimento)?\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/i); if (nasc) d.dataNasc = iso(nasc);
  d.carreira = g(/Carreira\s*:\s*([A-ZÀ-Ü][^\n]{2,60}?)(?:\s{2,}|\n|$)/);
  d.classe = g(/Classe\s*:\s*([A-E])\b/); d.escalao = g(/Escal[ãa]o\s*:?\s*([A-H])\b/);
  const ini = g(/In[ií]cio\s+da\s+Contagem\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/i); if (ini) d.dataIngresso = iso(ini);
  const bi = g(/(?:BI|Bilhete\s+de\s+Identidade)\s*(?:n\.?\s*[ºo°]?|N\.º)?\s*:?\s*(\d{12}[A-Z])\b/i); if (bi) d.bi = bi;
  const emi = g(/(?:Emitido|Data\s+de\s+emiss[ãa]o)\s*(?:em)?\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/i); if (emi) d.biEmissao = iso(emi);
  const val = g(/(?:V[áa]lido\s+at[ée]|Validade)\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/i); if (val) d.biValidade = iso(val);
  const pai = g(/Filia[çc][ãa]o\s*:?\s*([A-ZÀ-Ü][A-Za-zÀ-ü' .-]{5,60}?)\s+e\s+de\s+/i); if (pai) d.nomePai = pai;
  const mae = g(/Filia[çc][ãa]o\s*:?\s*[A-ZÀ-Ü][A-Za-zÀ-ü' .-]{5,60}?\s+e\s+de\s+([A-ZÀ-Ü][A-Za-zÀ-ü' .-]{5,60})/i); if (mae) d.nomeMae = mae;
  const nat = g(/Natural\s+de\s*:?\s*([A-ZÀ-Ü][A-Za-zÀ-ü -]{2,40}?)(?:[,.\n]|\s{2,})/i); if (nat) d.naturalidade = nat;
  const est = g(/Estado\s+civil\s*:?\s*(Solteir[oa]|Casad[oa]|Divorciad[oa]|Vi[úu]v[oa]|Uni[ãa]o de facto)/i); if (est) d.estadoCivil = est.charAt(0).toUpperCase() + est.slice(1).toLowerCase();
  const sexo = g(/Sexo\s*:?\s*(Masculino|Feminino|M|F)\b/i); if (sexo) d.sexo = /^f/i.test(sexo) ? 'F' : 'M';
  const vta = g(/[Vv]isad[oa]\s+(?:pelo\s+Tribunal\s+Administrativo\s+)?em\s+(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4})/); if (vta) d.vta = iso(vta) || isoExt(vta);
  if (/nomead[oa]\s+provisoriamente/i.test(T)) { const dt = g(/nomead[oa]\s+provisoriamente[^\n]{0,120}?(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4})/i); if (dt) d.dataNomeacaoProvisoria = iso(dt) || isoExt(dt); }
  if (/nomead[oa]\s+definitivamente/i.test(T)) { const dt = g(/nomead[oa]\s+definitivamente[^\n]{0,120}?(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4})/i); if (dt) d.dataNomeacaoDefinitiva = iso(dt) || isoExt(dt); }
  const nivel = g(/N[ií]vel(?:\s+Salarial)?\s*:?\s*(\d{1,2})\b/i); if (nivel && +nivel >= 1 && +nivel <= 21) d.nivelTSU = nivel;
  const banco = g(/\b(BCI|Millennium\s*bim|BIM|Standard\s*Bank|Absa|FNB|Moza|Letshego|Nedbank|Access|Ecobank|First\s*Capital|Socremo|UBA)\b/i); if (banco) d.banco = banco;
  Object.keys(d).forEach(k => { if (!d[k]) delete d[k]; });
  return d;
};
R.ROT_CAMPOS = { nome: 'Nome', nuit: 'NUIT', nib: 'NIB', banco: 'Banco', dataNasc: 'Data de nascimento', carreira: 'Carreira', classe: 'Classe (antiga)', escalao: 'Escalão (antigo)', dataIngresso: 'Ingresso no Aparelho do Estado', bi: 'N.º do BI', biEmissao: 'BI – emissão', biValidade: 'BI – validade', nomePai: 'Nome do pai', nomeMae: 'Nome da mãe', naturalidade: 'Naturalidade', estadoCivil: 'Estado civil', sexo: 'Sexo', vta: 'Visto do TA', dataNomeacaoProvisoria: 'Nomeação provisória', dataNomeacaoDefinitiva: 'Nomeação definitiva', nivelTSU: 'Nível salarial (TSU)' };
R.proporPreenchimento = async function (f, dados, origem) {
  const ks = Object.keys(dados).filter(k => R.ROT_CAMPOS[k] && String(f[k] || '') !== String(dados[k]));
  if (!ks.length) { R.aviso(Object.keys(dados).length ? 'O documento confirma os dados que já estão na ficha.' : 'Não encontrei no documento dados que se possam passar para a ficha.', Object.keys(dados).length ? 'ok' : 'erro'); return false; }
  const aviso = dados.nome && R.tokensNome && R.semelhanca(R.tokensNome(dados.nome).join(' '), R.tokensNome(f.nome).join(' ')) < 0.6 ? `<div class="caixa-info aviso">${R.ic('triangle-alert', 'p')} O nome no documento («${R.esc(dados.nome)}») é bastante diferente do da ficha. Confirme que o documento é desta pessoa.</div>` : '';
  const r = await R.modal({ titulo: 'Completar a Ficha – ' + f.nome, largura: 'largo', corpo: `<p>Dados encontrados em <b>${R.esc(origem || 'documento')}</b>. Marque os que quer passar para a ficha:</p>${aviso}
    <table class="tab"><thead><tr><th></th><th>Campo</th><th>Na ficha</th><th>No documento</th></tr></thead><tbody>${ks.map(k => `<tr><td><input type="checkbox" data-pc="${k}" ${f[k] && k === 'nome' ? '' : 'checked'}></td><td>${R.esc(R.ROT_CAMPOS[k])}</td><td>${R.esc(String(f[k] || '—'))}</td><td><b>${R.esc(String(dados[k]))}</b></td></tr>`).join('')}</tbody></table><p class="mudo">A leitura foi feita neste computador; nada foi enviado para fora. A alteração fica na auditoria.</p>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Passar para a Ficha', cls: 'prim', acc: m => Array.from(m.querySelectorAll('[data-pc]:checked')).map(x => x.dataset.pc) }] });
  if (!r || !r.length) return false;
  const novo = Object.assign({}, f); r.forEach(k => novo[k] = dados[k]);
  novo.observacoes = ((f.observacoes || '') + ` Dados completados a partir de ${origem || 'documento'} em ${R.fd(R.hoje())}.`).trim();
  await R.gravar('funcionarios', novo); R.aviso(r.length + ' campo(s) actualizado(s) na ficha.', 'ok'); return true;
};
R.extrairDeAnexo = async function (a) {
  const f = R.porId('funcionarios', a.funcionarioId); if (!f) return;
  try {
    let blob; const url = '/anexos/' + a.ficheiro;
    if (window.SGRH_FICHEIRO) { const x = await window.SGRH_FICHEIRO(url); blob = await (await fetch(x.url)).blob(); } else { const r = await fetch(url); if (!r.ok) throw new Error('Não foi possível abrir o anexo.'); blob = await r.blob(); }
    const t = await R.textoDeFicheiro(blob, a.nomeOriginal || a.ficheiro);
    if (/Recibo\s+De\s+Pagamento/i.test(t) && R.pode('remuneracoes')) R.aviso('É um recibo de salário: também pode carregá-lo em Remunerações.', 'info');
    await R.proporPreenchimento(f, R.extrairDadosFicha(t), '«' + (a.nomeOriginal || 'anexo') + '»'); R.encaminhar();
  } catch (e) { R.erro(e); }
};
/* o assistente: «preenche a ficha com este documento» numa ficha aberta → leitura local e proposta */
(function () {
  const env = R.enviarAssistente;
  document.addEventListener('submit', async e => {
    if (!e.target || e.target.id !== 'ass-form') return;
    const q = document.querySelector('#ass-q'); const p = q ? q.value : '';
    const m = /^#\/funcionario\/([A-Za-z0-9_-]+)/.exec(location.hash || '');
    if (!m || !R.assist || !R.assist.ficheiroOriginal || !/(preench|complet|actualiz|modific|passa|extra[ií]).{0,40}(ficha|dados)|ficha.{0,30}(preench|complet)/i.test(p)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const f = R.porId('funcionarios', m[1]); const fi = R.assist.ficheiroOriginal;
    try {
      const t = await R.textoDeFicheiro(fi, fi.name); const d = R.extrairDadosFicha(t);
      R.assist.hist = R.assist.hist || []; R.assist.hist.push({ papel: 'eu', texto: p, doc: 'ficheiro «' + fi.name + '»', quando: new Date().toISOString() });
      R.assist.hist.push({ papel: 'assistente', texto: Object.keys(d).length ? `Li o documento **neste computador** (sem o enviar) e encontrei ${Object.keys(d).length} dado(s) para a ficha de **${f.nome}**: ${Object.keys(d).map(k => R.ROT_CAMPOS[k] || k).join(', ')}. Abri a proposta para confirmar campo a campo.` : 'Não encontrei dados de ficha no texto deste documento. Se for uma imagem digitalizada, passe-a a PDF com texto ou preencha à mão.', quando: new Date().toISOString() });
      q.value = ''; R.assist.doc = null; R.assist.ficheiroOriginal = null; const a = R.$('#ass-anexo'); if (a) { a.classList.add('oculto'); a.innerHTML = ''; }
      R.pintarAssistente(); if (Object.keys(d).length) { await R.proporPreenchimento(f, d, '«' + fi.name + '»'); R.encaminhar(); }
    } catch (er) { R.erro(er); }
  }, true);
  const an = R.anexarAssistente; if (an) R.anexarAssistente = async function (fi) {
    if (fi && !String(fi.type).startsWith('image/')) R.assist.ficheiroOriginal = fi;
    if (fi && R.extensao(fi.name) === 'pdf') { // 2.13 – PDF com texto também pode ir para o assistente
      try { const t = await R.textoDeFicheiro(fi, fi.name); R.assist.doc = { nome: fi.name, texto: t.slice(0, 6000) }; const a = R.$('#ass-anexo'); a.classList.remove('oculto'); a.innerHTML = `<span class="nm-chip">${R.ic('file-text', 'p')} ${R.esc(fi.name)} <small>${R.num(t.length)} caracteres</small><button type="button" title="Retirar">×</button></span>`; a.querySelector('button').onclick = () => { R.assist.doc = null; R.assist.ficheiroOriginal = null; a.classList.add('oculto'); a.innerHTML = ''; }; R.aviso(/ficha|funcionario\//.test(location.hash) ? 'PDF anexado. Escreva, por exemplo, «preenche a ficha com este documento» – a leitura é feita neste computador.' : 'PDF anexado ao pedido (os nomes dos funcionários são escondidos).'); } catch (er) { R.aviso(er.message, 'erro'); }
      return;
    }
    return an.apply(this, arguments);
  };
  void env;
})();

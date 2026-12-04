/* SGRH-Marávia 2.1 – Folhas de salários do e-CAF (PDF «Relatório de Abonos e Descontos por Vinculação»)
   Lê as subfolhas em PDF, extrai NUIT, nome, abonos e descontos (incluindo os bancários) e completa as fichas. */
'use strict';
R.carregarPdfJs = () => window.pdfjsLib ? Promise.resolve() : new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'vendor/pdf.min.js'; s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; ok(); }; s.onerror = () => erro(new Error('Não foi possível carregar o leitor de PDF.')); document.head.appendChild(s); });
R.BANCOS_FOLHA = ['233', '234', '278', '437', '439', '451', '452', '454', '456', '457', '459', '480', '487', '488', '571'];
R.numPt = s => parseFloat(String(s).replace(/\./g, '').replace(',', '.'));

/* Converte uma página do PDF em linhas de texto, com espaços largos entre colunas (como o pdftotext -layout). */
R.linhasPdf = async function (pdf) {
  const linhas = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const pg = await pdf.getPage(p); const tc = await pg.getTextContent();
    const grupos = new Map();
    tc.items.forEach(it => { if (!it.str) return; const y = Math.round(it.transform[5] / 2); const g = grupos.get(y) || []; g.push(it); grupos.set(y, g); });
    [...grupos.keys()].sort((a, b) => b - a).forEach(y => {
      const its = grupos.get(y).sort((a, b) => a.transform[4] - b.transform[4]); let s = '', fim = null;
      its.forEach(it => { const x = it.transform[4]; if (fim != null) { const gap = x - fim; s += gap > 7 ? '    ' : gap > 1.2 ? ' ' : ''; } s += it.str; fim = x + (it.width || 0); });
      linhas.push(s);
    });
  }
  return linhas;
};
R.lerFolhaECAF = async function (ficheiro) {
  await R.carregarPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await ficheiro.arrayBuffer()) }).promise;
  const L = await R.linhasPdf(pdf); const t = L.join('\n');
  /* Nalguns PDF do e-CAF o rótulo e o valor saem em linhas separadas (o valor pode vir antes do rótulo):
     procura-se primeiro na mesma linha e depois nas linhas vizinhas. */
  const cab = L.slice(0, 80);
  const campo = (rot, re) => { const i = cab.findIndex(l => rot.test(l)); if (i < 0) return null; const m = re.exec(cab[i].replace(rot, '')); if (m) return m; for (const j of [i - 1, i + 1, i - 2, i + 2]) { const x = cab[j] && re.exec(cab[j].trim()); if (x && !/:\s*$/.test(cab[j])) return x; } return null; };
  const org = /Classificador Orgânico:[ \t]*(\d{2}[A-Z]\d{6})\s*-\s*(.+)/.exec(t) || campo(/Classificador Org[âa]nico:/, /^\s*(\d{2}[A-Z]\d{6})\s*-\s*(.+)$/) || /^\s*(\d{2}[A-Z]\d{6})\s*-\s*(.+)$/m.exec(cab.join('\n'));
  const mes = /Mês da Folha:[ \t]*(\d+)/.exec(t) || campo(/Mês da Folha:/, /^\s*(\d{1,2})\s*$/), ano = /Ano da Folha:[ \t]*(\d+)/.exec(t) || campo(/Ano da Folha:/, /^\s*(\d{4})\s*$/);
  if (!org || !/Subfolha|e-CAF|Abonos/i.test(t)) throw new Error(ficheiro.name + ': não parece uma subfolha de salários do e-CAF.');
  const out = []; let cur = null, sec = null;
  for (const ln of L) {
    if (/Detalhamento de Totais|Sumarização/.test(ln)) break;
    let m = /^\s*(\d{9})\s+(.+?)\s+([\d.]+,\d\d)\s+([\d.]+,\d\d)\s+(-?[\d.]+,\d\d)\s*$/.exec(ln);
    if (m) { cur = { nuit: m[1], nome: m[2].trim(), abonos: [], descontos: [], totalAbonos: R.numPt(m[3]), totalDescontos: R.numPt(m[4]), liquido: R.numPt(m[5]), organico: org[1], unidadeFolha: org[2].trim(), mes: (ano ? ano[1] : '') + '-' + String(mes ? mes[1] : '').padStart(2, '0') }; out.push(cur); sec = null; continue; }
    if (/^\s*Abonos:/.test(ln)) { sec = 'abonos'; continue; }
    if (/^\s*Descontos:/.test(ln)) { sec = 'descontos'; continue; }
    m = /^\s*(\d{3})\s*-\s*(.+?)\s+([\d.]+,\d\d)\s*$/.exec(ln);
    if (m && cur && sec) cur[sec].push({ codigo: m[1], descricao: m[2].trim().replace(/Cr¿¿ditos/g, 'Créditos'), valor: R.numPt(m[3]) });
  }
  out.forEach(o => { o.descontosBancarios = Math.round(100 * o.descontos.filter(d => R.BANCOS_FOLHA.includes(d.codigo)).reduce((s, d) => s + d.valor, 0)) / 100; o.vencimentoBase = (o.abonos.find(a => ['801', '101'].includes(a.codigo)) || {}).valor || null; o.confere = Math.abs(o.abonos.reduce((s, a) => s + a.valor, 0) - o.totalAbonos) < 0.05 && Math.abs(o.descontos.reduce((s, a) => s + a.valor, 0) - o.totalDescontos) < 0.05; });
  return out;
};
R.tokensNome = n => R.semAcento(String(n || '')).toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(t => t && !['DE', 'DA', 'DO', 'DOS', 'DAS', 'E'].includes(t));
R.semelhanca = (a, b) => { const bg = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; }; const A = bg(a), B = bg(b); let i = 0; A.forEach((v, k) => { i += Math.min(v, B.get(k) || 0); }); return (2 * i) / Math.max(1, a.length + b.length - 2); };
R.corresponderFolha = function (linhas) {
  const F = R.dados.funcionarios, porNuit = new Map(F.filter(f => f.nuit).map(f => [String(f.nuit).replace(/\D/g, ''), f]));
  const chave = n => R.tokensNome(n).join(' ');
  const porNome = new Map(); F.forEach(f => { const k = chave(f.nome); porNome.set(k, porNome.has(k) ? null : f); });
  const usados = new Set();
  return linhas.map(l => {
    let f = porNuit.get(l.nuit), modo = f ? 'NUIT' : '';
    if (!f) { const k = chave(l.nome); f = porNome.get(k); if (f) modo = 'Nome igual'; }
    if (!f) {
      const t = R.tokensNome(l.nome), k = t.join(' '); const cands = F.map(x => { const tx = R.tokensNome(x.nome); const inter = t.filter(w => tx.includes(w)).length; const sc = R.semelhanca(k, tx.join(' ')); return { x, sc: sc + 0.05 * inter, ok: tx.length && R.semelhanca(t[0] || '', tx[0]) >= 0.6 && ((inter >= 3 && (t.every(w => tx.includes(w)) || tx.every(w => t.includes(w)))) || sc >= 0.86) }; }).filter(c => c.ok).sort((a, b) => b.sc - a.sc);
      if (cands.length === 1 || (cands.length > 1 && cands[0].sc - cands[1].sc > 0.08)) { f = cands[0].x; modo = 'Nome aproximado'; }
    }
    if (f && usados.has(f.id)) { f = null; modo = ''; }
    if (f) usados.add(f.id);
    const nuitDif = f && f.nuit && String(f.nuit).replace(/\D/g, '') !== l.nuit;
    return Object.assign({}, l, { f, modo: f ? modo : 'Sem correspondência', nuitDif });
  });
};

R.rota('/folhas', function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">Área reservada à equipa de Recursos Humanos.</div>'; return; }
  const st = R.estado.folhas = R.estado.folhas || { linhas: null };
  const comFolha = R.dados.funcionarios.filter(f => f.folhaSalario);
  el.innerHTML = R.cabPagina('Folhas de Salários (e-CAF)', 'Carregue as subfolhas em PDF («Relatório de Abonos e Descontos por Vinculação») de cada orgânico (SDEJT e escolas). O sistema extrai o NUIT, o vencimento, os abonos e os descontos – incluindo os bancários – e completa as fichas dos funcionários. Os valores ficam visíveis apenas para a equipa de RH.') +
    `<div class="grelha g3"><div class="cartao"><h3>Carregar Subfolhas</h3><input type="file" id="fo-f" accept=".pdf,.zip" multiple><button class="btn prim" id="fo-ler" style="margin-top:10px">Ler as Folhas</button><p class="mudo">Pode escolher vários PDF de uma vez (um por orgânico) ou um ficheiro .zip com as folhas de vários meses e anos. Também pode arrastá-los para este cartão.</p></div>
     <div class="cartao"><h3>Última Folha Registada</h3>${comFolha.length ? R.dlDados([['Mês', R.esc(R.uniq(comFolha.map(f => f.folhaSalario.mes)).sort().slice(-1)[0] || '')], ['Funcionários com folha', comFolha.length], ['Total líquido', R.num(comFolha.reduce((s, f) => s + (f.folhaSalario.liquido || 0), 0), 2) + ' MT'], ['Descontos bancários', R.num(comFolha.reduce((s, f) => s + (f.folhaSalario.descontosBancarios || 0), 0), 2) + ' MT'], ['Recebem menos de 1/3 do bruto', comFolha.filter(f => f.folhaSalario.liquido < f.folhaSalario.totalAbonos / 3).length]]) + '<button class="btn" id="fo-xls" style="margin-top:10px">⬇ Excel da Folha Registada</button>' : '<p class="mudo">Ainda não foi carregada nenhuma folha.</p>'}</div>
     <div class="cartao"><h3>Para que Serve</h3><ul style="padding-left:18px;line-height:1.6"><li>Completar os <b>NUIT</b> em falta e detectar NUIT divergentes.</li><li>Conhecer os <b>códigos e nomes dos descontos</b> e os <b>descontos bancários</b> de cada funcionário.</li><li>Identificar funcionários pagos que <b>não constam da base</b>.</li><li>Ver o <b>vencimento por nível</b> para actualizar a Tabela Salarial.</li></ul></div></div>
     <div id="fo-res" style="margin-top:16px"></div>`;
  const xlsFolha = (lst, nome) => {
    const cods = {}; lst.forEach(f => { const fs = f.folhaSalario || f; fs.descontos.forEach(d => cods[d.codigo] = d.descricao); fs.abonos.forEach(a => cods['A' + a.codigo] = a.descricao); });
    const dcs = Object.keys(cods).filter(k => k[0] !== 'A').sort(), abs = Object.keys(cods).filter(k => k[0] === 'A').sort();
    const linha = x => { const fs = x.folhaSalario || x; return [x.nome, fs.nuit || x.nuit, fs.unidadeFolha, fs.vencimentoBase || ''].concat(abs.map(k => fs.abonos.filter(a => 'A' + a.codigo === k).reduce((s, a) => s + a.valor, 0) || ''), [fs.totalAbonos], dcs.map(k => fs.descontos.filter(d => d.codigo === k).reduce((s, d) => s + d.valor, 0) || ''), [fs.totalDescontos, fs.descontosBancarios, fs.liquido, fs.totalAbonos ? Math.round(1000 * fs.liquido / fs.totalAbonos) / 10 : '']); };
    const resumo = dcs.map(k => { const l = lst.map(x => (x.folhaSalario || x).descontos.filter(d => d.codigo === k)).flat(); return [k, cods[k], R.BANCOS_FOLHA.includes(k) ? 'Bancário / crédito' : 'Legal / social', new Set(lst.filter(x => (x.folhaSalario || x).descontos.some(d => d.codigo === k))).size, Math.round(100 * l.reduce((s, d) => s + d.valor, 0)) / 100]; });
    R.exportarExcel(nome, [
      { nome: 'Resumo dos descontos', linhas: [['Código', 'Desconto', 'Natureza', 'N.º de funcionários', 'Valor total (MT)']].concat(resumo) },
      { nome: 'Por funcionário', linhas: [['Nome', 'NUIT', 'Orgânico', 'Vencimento base'].concat(abs.map(k => k.slice(1) + ' – ' + cods[k]), ['Total abonos'], dcs.map(k => k + ' – ' + cods[k]), ['Total descontos', 'Descontos bancários', 'Líquido', 'Líquido (% do bruto)'])].concat(lst.map(linha)) },
      { nome: 'Abaixo de 1 terço', linhas: [['Nome', 'NUIT', 'Orgânico', 'Total abonos', 'Descontos bancários', 'Líquido', '% do bruto']].concat(lst.filter(x => { const fs = x.folhaSalario || x; return fs.liquido < fs.totalAbonos / 3; }).map(x => { const fs = x.folhaSalario || x; return [x.nome, fs.nuit || x.nuit, fs.unidadeFolha, fs.totalAbonos, fs.descontosBancarios, fs.liquido, Math.round(1000 * fs.liquido / fs.totalAbonos) / 10]; })) }],
      { titulo: 'Folha de salários – abonos e descontos por funcionário' });
  };
  if (comFolha.length) R.$('#fo-res').insertAdjacentHTML('beforebegin', R.indicadoresFolha(comFolha)); // 2.13
  // 2.14 – E1: folhas guardadas por ano, mês e orgânico (totais, sem nomes)
  R.$('#fo-res').insertAdjacentHTML('afterend', `<div class="cartao" style="margin-top:16px" id="fo-hist"><h3>${R.ic('calendar-days')} Folhas por Ano e Mês</h3><div class="vazio">A carregar…</div></div>`);
  R.api('/api/folhas/resumo', { daPagina: true }).then(l => R.desenharResumoFolhas && R.desenharResumoFolhas(R.$('#fo-hist'), l)).catch(e => { const h = R.$('#fo-hist'); if (h) h.querySelector('.vazio').textContent = e.message; });
  const bx = R.$('#fo-xls'); if (bx) bx.onclick = () => xlsFolha(comFolha.map(f => Object.assign({ nuit: f.nuit }, f)), 'Folha de salarios ' + (comFolha[0] || {}).folhaSalario.mes);
  const mostrar = () => {
    const L = st.linhas; if (!L) return;
    const c = R.$('#fo-res'); const cont = R.contar(L, l => l.modo);
    c.innerHTML = `<div class="cartao"><h3>Resultado da Leitura – ${L.length} vinculações</h3><p>${Object.entries(cont).map(([k, v]) => `<span class="etiqueta ${k === 'Sem correspondência' ? 'lar' : k === 'NUIT' || k === 'Nome igual' ? 'verde' : 'azul'}">${k}: ${v}</span>`).join(' ')} ${L.filter(l => l.nuitDif).length ? `<span class="etiqueta verm">NUIT diferente: ${L.filter(l => l.nuitDif).length}</span>` : ''} ${L.filter(l => !l.confere).length ? `<span class="etiqueta verm">Totais por conferir: ${L.filter(l => !l.confere).length}</span>` : ''}</p>
     <div class="accoes" style="margin:8px 0"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="fo-novos" checked> Criar fichas para os pagos que não constam da base</label><button class="btn" id="fo-x2">⬇ Excel Desta Leitura</button><button class="btn prim" id="fo-apl">✔ Aplicar às Fichas</button></div><div id="fo-t"></div></div>`;
    R.tabela(R.$('#fo-t'), { linhas: L.map((l, k) => Object.assign(l, { id: 'L' + k })), exportar: false, cols: [{ l: 'Nome na folha', k: 'nome' }, { l: 'NUIT', k: 'nuit' }, { l: 'Ficha', v: l => l.f ? l.f.nome : '', f: l => l.f ? `<a href="#/funcionario/${l.f.id}">${R.esc(l.f.nome)}</a>` : '<span class="mudo">–</span>' }, { l: 'Correspondência', k: 'modo', f: l => `${R.esc(l.modo)}${l.nuitDif ? ` <span class="etiqueta verm" title="NUIT na ficha: ${R.esc(l.f.nuit)}">NUIT diferente</span>` : ''}` }, { l: 'Orgânico', k: 'unidadeFolha' }, { l: 'Bruto', num: true, v: l => l.totalAbonos, f: l => R.num(l.totalAbonos, 2) }, { l: 'Desc. bancários', num: true, v: l => l.descontosBancarios, f: l => R.num(l.descontosBancarios, 2) }, { l: 'Líquido', num: true, v: l => l.liquido, f: l => `${R.num(l.liquido, 2)}${l.liquido < l.totalAbonos / 3 ? ' <span class="etiqueta lar">&lt; 1/3</span>' : ''}` }] });
    R.$('#fo-x2').onclick = () => xlsFolha(L, 'Leitura da folha ' + (L[0] || {}).mes);
    R.$('#fo-apl').onclick = async () => {
      const novos = R.$('#fo-novos').checked; const docs = [];
      const fsDe = l => ({ mes: l.mes, organico: l.organico, unidadeFolha: l.unidadeFolha, vencimentoBase: l.vencimentoBase, totalAbonos: l.totalAbonos, totalDescontos: l.totalDescontos, liquido: l.liquido, abonos: l.abonos, descontos: l.descontos, descontosBancarios: l.descontosBancarios });
      // 2.14 – a ficha fica com a folha MAIS RECENTE de cada pessoa (carregar meses antigos já não a substitui)
      const ultima = {}; L.forEach(l => { const k = l.f ? 'F' + l.f.id : 'N' + l.nuit; if (!ultima[k] || l.mes > ultima[k].mes) ultima[k] = l; });
      Object.values(ultima).forEach(l => {
        const fs = fsDe(l);
        if (l.f) { const d = Object.assign({}, l.f); if (!l.f.folhaSalario || !l.f.folhaSalario.mes || l.f.folhaSalario.mes <= l.mes) d.folhaSalario = fs; if (!d.nuit || l.nuitDif) { if (l.nuitDif) d.observacoes = ((d.observacoes || '') + ` NUIT anterior ${l.f.nuit} substituído pelo da folha ${l.mes}.`).trim(); d.nuit = l.nuit; } docs.push(d); }
        else if (novos) docs.push({ nome: R.nomeProprio(l.nome), nuit: l.nuit, situacao: 'Activo', nacionalidade: 'Moçambicana', relacaoQuadro: 'AQ: desempenho normal', folhaSalario: fs, localOriginal: l.unidadeFolha, observacoes: `Criado a partir da folha de salários ${l.mes} – completar a ficha.`, origemDados: 'Folha de salários e-CAF ' + l.mes });
      });
      if (!docs.length) return R.aviso('Nada a aplicar.');
      if (!await R.confirmar(`Actualizar ${docs.filter(d => d.id).length} fichas${novos ? ` e criar ${docs.filter(d => !d.id).length} novas` : ''}?`)) return;
      try {
        for (let i = 0; i < docs.length; i += 100) await R.gravar('funcionarios', docs.slice(i, i + 100), true);
        // 2.14 – E1: cada mês fica guardado por funcionário (Remunerações, reservado) – base dos recibos e declarações emitidos
        let nRem = 0;
        if (R.pode('remuneracoes')) {
          const porNuit = new Map(R.dados.funcionarios.filter(f => f.nuit).map(f => [String(f.nuit).replace(/\D/g, ''), f]));
          const rems = L.map(l => { const f = l.f || porNuit.get(l.nuit); if (!f) return null; const ant = (R.dados.remuneracoes || []).find(x => x.funcionarioId === f.id && x.mes === l.mes); return Object.assign({}, ant || {}, fsDe(l), { funcionarioId: f.id, nuit: l.nuit, conferido: l.confere, origem: 'Folha de salários (e-CAF)' }); }).filter(Boolean);
          for (let i = 0; i < rems.length; i += 200) await R.gravar('remuneracoes', rems.slice(i, i + 200), true);
          nRem = rems.length;
        }
        R.aviso('Folha aplicada às fichas' + (nRem ? ' e ' + nRem + ' meses guardados em Remunerações' : R.pode('remuneracoes') ? '' : ' (os valores mensais por pessoa só ficam guardados por quem tem o acesso «Remunerações»)') + '.', 'ok'); st.linhas = null; R.encaminhar();
      } catch (e) { R.erro(e); }
    };
  };
  R.zonaLargar && R.zonaLargar(R.$('#fo-f').closest('.cartao'), fs => { R._folhasLargadas = fs; R.$('#fo-ler').click(); }, 'Largue aqui os PDF ou o .zip das folhas');
  R.$('#fo-ler').onclick = async () => {
    const fs0 = R._folhasLargadas || Array.from(R.$('#fo-f').files); R._folhasLargadas = null; if (!fs0.length) return R.aviso('Escolha os ficheiros PDF ou ZIP.', 'erro');
    R.$('#fo-res').innerHTML = '<div class="vazio">A ler as folhas…</div>';
    try {
      // 2.7 – ficheiros .zip: abrir e ler todos os PDF lá dentro (vários meses e anos de uma vez)
      const fs = [];
      for (const f of fs0) {
        if (/\.zip$/i.test(f.name)) { const z = await JSZip.loadAsync(await f.arrayBuffer()); for (const e of Object.values(z.files)) if (!e.dir && /\.pdf$/i.test(e.name)) fs.push(new File([await e.async('blob')], e.name.split('/').pop(), { type: 'application/pdf' })); }
        else fs.push(f);
      }
      let L = [], erros = [], k = 0;
      for (const f of fs) { k++; R.$('#fo-res').innerHTML = `<div class="vazio">${R.ic('loader', 'p roda')} A ler ${k} de ${fs.length}: ${R.esc(f.name)}</div>`; try { L = L.concat(await R.lerFolhaECAF(f)); } catch (er) { erros.push(er.message || String(er)); } }
      if (!L.length && erros.length) throw new Error(erros.join(' · '));
      // 2.14 – E1: vários meses de uma vez – a correspondência faz-se mês a mês (a mesma pessoa aparece em cada mês)
      const porMes = {}; L.forEach(l => (porMes[l.mes] = porMes[l.mes] || []).push(l));
      st.linhas = Object.keys(porMes).sort().flatMap(m => R.corresponderFolha(porMes[m])); mostrar();
      if (erros.length) R.aviso(erros.length + ' ficheiro(s) não foram lidos: ' + erros.slice(0, 3).join(' · '), 'erro');
    }
    catch (e) { R.$('#fo-res').innerHTML = `<div class="caixa-info aviso">${R.esc(e.message || e)}</div>`; }
  };
  mostrar();
});

/* 2.13 – indicadores de gastos com pessoal a partir da última folha registada */
R.indicadoresFolha = function (lst) {
  const fs = f => f.folhaSalario, soma = (a, g) => Math.round(100 * a.reduce((s, x) => s + (+g(x) || 0), 0)) / 100;
  const bruto = soma(lst, f => fs(f).totalAbonos), desc = soma(lst, f => fs(f).totalDescontos), banc = soma(lst, f => fs(f).descontosBancarios), liq = soma(lst, f => fs(f).liquido);
  const venc = soma(lst, f => fs(f).vencimentoBase), legais = Math.round(100 * (desc - banc)) / 100;
  const grupo = (chave) => { const m = {}; lst.forEach(f => { const k = chave(f) || '(sem indicação)'; const g = m[k] = m[k] || { k, n: 0, b: 0, l: 0, bc: 0 }; g.n++; g.b += +fs(f).totalAbonos || 0; g.l += +fs(f).liquido || 0; g.bc += +fs(f).descontosBancarios || 0; }); return Object.values(m).sort((a, b) => b.b - a.b); };
  const tab = (tit, rows) => `<h4 style="margin:14px 0 6px">${tit}</h4><div class="tabela-env"><table class="tab"><thead><tr><th>Grupo</th><th class="num">Pessoas</th><th class="num">Bruto (MT)</th><th class="num">% do bruto</th><th class="num">Média por pessoa</th><th class="num">Descontos bancários</th><th class="num">Líquido</th></tr></thead><tbody>${rows.map(g => `<tr><td>${R.esc(g.k)}</td><td class="num">${g.n}</td><td class="num">${R.num(Math.round(g.b))}</td><td class="num">${R.pct(g.b, bruto)}</td><td class="num">${R.num(Math.round(g.b / g.n))}</td><td class="num">${R.num(Math.round(g.bc))}</td><td class="num">${R.num(Math.round(g.l))}</td></tr>`).join('')}</tbody></table></div>`;
  const abonos = {}; lst.forEach(f => (fs(f).abonos || []).forEach(a => { const x = abonos[a.codigo] = abonos[a.codigo] || { k: a.codigo + ' – ' + a.descricao, n: 0, v: 0 }; x.n++; x.v += a.valor; }));
  const descs = {}; lst.forEach(f => (fs(f).descontos || []).forEach(a => { const x = descs[a.codigo] = descs[a.codigo] || { k: a.codigo + ' – ' + a.descricao, n: 0, v: 0, b: R.BANCOS_FOLHA.includes(a.codigo) }; x.n++; x.v += a.valor; }));
  const topo = (o, t) => `<h4 style="margin:14px 0 6px">${t}</h4><div class="tabela-env"><table class="tab"><thead><tr><th>Código</th><th class="num">Pessoas</th><th class="num">Total (MT)</th><th class="num">% do bruto</th></tr></thead><tbody>${Object.values(o).sort((a, b) => b.v - a.v).slice(0, 12).map(x => `<tr><td>${R.esc(x.k)}${x.b ? ' <span class="etiqueta azul">bancário</span>' : ''}</td><td class="num">${x.n}</td><td class="num">${R.num(Math.round(x.v))}</td><td class="num">${R.pct(x.v, bruto)}</td></tr>`).join('')}</tbody></table></div>`;
  const endiv = lst.filter(f => fs(f).liquido < fs(f).totalAbonos / 3).length, comBanc = lst.filter(f => fs(f).descontosBancarios > 0).length;
  const un = f => (R.porId('unidades', f.unidadeId) || {}).nome || fs(f).unidadeFolha;
  return `<div class="cartao" style="margin-top:16px"><h3>${R.ic('chart-column')} Indicadores de Gastos com Pessoal – ${R.esc(R.uniq(lst.map(f => fs(f).mes)).sort().slice(-1)[0] || '')}</h3>
    <div class="grelha g4"><div class="kpi"><span class="rot">Massa salarial bruta (mês)</span><span class="val">${R.num(Math.round(bruto))}</span><span class="sub">≈ ${R.num(Math.round(bruto * 12))} MT por ano</span></div><div class="kpi"><span class="rot">Vencimentos base</span><span class="val">${R.num(Math.round(venc))}</span><span class="sub">${R.pct(venc, bruto)} do bruto; o resto são subsídios e bónus</span></div><div class="kpi"><span class="rot">Descontos legais e sociais</span><span class="val">${R.num(Math.round(legais))}</span><span class="sub">${R.pct(legais, bruto)} do bruto</span></div><div class="kpi"><span class="rot">Descontos bancários</span><span class="val">${R.num(Math.round(banc))}</span><span class="sub">${comBanc} pessoas (${R.pct(comBanc, lst.length)}) com créditos</span></div>
    <div class="kpi"><span class="rot">Total líquido pago</span><span class="val">${R.num(Math.round(liq))}</span><span class="sub">${R.pct(liq, bruto)} do bruto</span></div><div class="kpi"><span class="rot">Bruto médio por pessoa</span><span class="val">${R.num(Math.round(bruto / lst.length))}</span></div><div class="kpi"><span class="rot">Líquido médio por pessoa</span><span class="val">${R.num(Math.round(liq / lst.length))}</span></div><div class="kpi"><span class="rot">Líquido abaixo de 1 terço do bruto</span><span class="val">${endiv}</span><span class="sub">${R.pct(endiv, lst.length)} – risco de sobreendividamento</span></div></div>
    <details style="margin-top:10px"><summary><b>Ver os gastos por sector, carreira, sexo e tipo de abono ou desconto</b></summary>
    ${tab('Por sector / escola', grupo(un))}${tab('Por carreira', grupo(f => R.familiaCarreira ? R.familiaCarreira(f.carreira) : f.carreira))}${tab('Por sexo', grupo(f => f.sexo === 'F' ? 'Mulheres' : f.sexo === 'M' ? 'Homens' : ''))}${tab('Por vínculo', grupo(f => f.provimento || f.vinculo || f.relacaoQuadro))}
    ${topo(abonos, 'Abonos com maior peso')}${topo(descs, 'Descontos com maior peso')}</details></div>`;
};

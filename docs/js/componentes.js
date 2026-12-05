/* SGRH-Marávia – componentes de interface: formulários, tabelas, menu, encaminhamento */
'use strict';

/* ---------------- Formulários declarativos ----------------
  campo: {k, l, t: text|date|number|select|textarea|check|datalist|func|unidade|hidden, op, w, req, ajuda, ro} */
R.opcoes = function (op) {
  if (typeof op === 'function') op = op();
  return (op || []).map(o => Array.isArray(o) ? o : [o, o]);
};
R.form = function (campos, doc = {}) {
  return `<div class="form">${campos.map(c => R.campoHtml(c, doc)).join('')}</div>`;
};
R.campoHtml = function (c, doc) {
  if (c.sep) return `<div class="campo w6" style="margin-top:6px"><h4 style="margin:0;border-bottom:1px solid var(--linha);padding-bottom:4px">${R.esc(c.sep)}</h4></div>`;
  const v = doc[c.k] == null ? (c.def == null ? '' : c.def) : doc[c.k];
  const id = 'c_' + c.k + '_' + Math.random().toString(36).slice(2, 7);
  const ro = c.ro ? 'readonly' : '';
  const req = c.req ? ' required' : '';
  let inp = '';
  switch (c.t) {
    case 'select': {
      const ops = R.opcoes(c.op);
      const tem = ops.some(([val]) => String(val) === String(v));
      inp = `<select id="${id}" data-k="${c.k}"${req} ${c.ro ? 'disabled' : ''}><option value="">${c.vazio || '–'}</option>${ops.map(([val, lab]) => `<option value="${R.esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${R.esc(lab)}</option>`).join('')}${!tem && v !== '' ? `<option value="${R.esc(v)}" selected>${R.esc(v)} (valor anterior)</option>` : ''}</select>`;
      break;
    }
    case 'datalist': {
      const ops = R.opcoes(c.op);
      inp = `<input id="${id}" data-k="${c.k}" list="${id}_l" value="${R.esc(v)}" ${ro}${req} autocomplete="off"><datalist id="${id}_l">${ops.map(([val]) => `<option value="${R.esc(val)}">`).join('')}</datalist>`;
      break;
    }
    case 'textarea': inp = `<textarea id="${id}" data-k="${c.k}" ${ro}${req} rows="${c.linhas || 3}">${R.esc(v)}</textarea>`; break;
    case 'check': return `<div class="campo chk ${c.w ? 'w' + c.w : ''}"><input type="checkbox" id="${id}" data-k="${c.k}" data-t="check" ${v === true || v === 'true' ? 'checked' : ''} ${c.ro ? 'disabled' : ''}><label for="${id}" style="font-weight:500">${R.esc(c.l)}</label></div>`;
    case 'unidade': {
      const us = R.ordenarPor(R.dados.unidades.filter(u => u.activa !== false || u.id === v), u => u.nome);
      inp = `<select id="${id}" data-k="${c.k}"${req}><option value="">–</option>${us.map(u => `<option value="${u.id}" ${u.id === v ? 'selected' : ''}>${R.esc(u.nome)}</option>`).join('')}</select>`;
      break;
    }
    case 'func': {
      const f = R.porId('funcionarios', v);
      inp = `<div style="display:flex;gap:6px"><input type="hidden" data-k="${c.k}" value="${R.esc(v)}"><input id="${id}" readonly value="${R.esc(f ? f.nome : '')}" placeholder="Clique para escolher…" style="cursor:pointer" data-escolher-func="${c.k}"><button type="button" class="btn peq" data-escolher-func="${c.k}">Escolher</button></div>`;
      break;
    }
    default:
      inp = `<input id="${id}" type="${c.t || 'text'}" data-k="${c.k}" value="${R.esc(v)}" ${ro}${req} ${c.min != null ? 'min="' + c.min + '"' : ''} ${c.max != null ? 'max="' + c.max + '"' : ''} ${c.passo ? 'step="' + c.passo + '"' : ''} ${c.ph ? 'placeholder="' + R.esc(c.ph) + '"' : ''}>`;
  }
  return `<div class="campo ${c.w ? 'w' + c.w : ''}"><label for="${id}">${R.esc(c.l)}${c.req ? ' <span class="obr">*</span>' : ''}</label>${inp}${c.ajuda ? `<span class="ajuda">${c.ajuda}</span>` : ''}</div>`;
};
R.lerForm = function (el, base = {}) {
  const o = Object.assign({}, base);
  el.querySelectorAll('[data-k]').forEach(i => {
    if (i.dataset.t === 'check') o[i.dataset.k] = i.checked;
    else if (i.type === 'number') o[i.dataset.k] = i.value === '' ? '' : +i.value;
    else o[i.dataset.k] = typeof i.value === 'string' ? i.value.trim() : i.value;
  });
  return o;
};
R.validarForm = function (el) {
  const falta = [];
  el.querySelectorAll('[required]').forEach(i => { if (!i.value) { falta.push(i.closest('.campo').querySelector('label').textContent.replace('*', '').trim()); i.style.borderColor = 'var(--vermelho)'; } else i.style.borderColor = ''; });
  if (falta.length) { R.aviso('Preencha os campos obrigatórios: ' + falta.join(', '), 'erro'); return false; }
  return true;
};
R.ligarEscolhaFunc = function (el, filtro) {
  el.querySelectorAll('[data-escolher-func]').forEach(b => b.onclick = async () => {
    const k = b.dataset.escolherFunc;
    const id = await R.escolherFuncionario(filtro);
    if (!id) return;
    const f = R.porId('funcionarios', id);
    el.querySelector(`input[type=hidden][data-k="${k}"]`).value = id;
    el.querySelector(`input[readonly][data-escolher-func="${k}"]`).value = f.nome;
    el.dispatchEvent(new CustomEvent('func-escolhido', { detail: { k, id } }));
  });
};
R.escolherFuncionario = function (filtro, titulo = 'Escolher funcionário') {
  return new Promise(resolve => {
    let escolhido = null;
    R.modal({
      titulo, largura: 'largo',
      corpo: `<input id="ef-q" type="search" placeholder="Escreva o nome, crachá ou NUIT…" style="margin-bottom:10px"><div id="ef-res" style="max-height:420px;overflow:auto"></div>`,
      botoes: [{ l: 'Cancelar', v: null }],
      aoAbrir: (m, fechar) => {
        const q = m.querySelector('#ef-q'), res = m.querySelector('#ef-res');
        const base = R.dados.funcionarios.filter(f => !filtro || filtro(f));
        const mostrar = () => {
          // 2.14.3 (106): pesquisa por nome, NUIT, n.º de processo ou crachá; os que começam pelo
          // que se escreveu vêm primeiro (ex.: «ana» traz primeiro as Ana…); o NUIT compara-se sem espaços.
          const t0 = R.semAcento(q.value).trim(), t = t0.replace(/\s+/g, '');
          const peso = f => { if (!t0) return 0; const nome = R.semAcento(f.nome || '').toLowerCase(), nuit = String(f.nuit || '').replace(/\D/g, ''), proc = String(f.nProcesso || ''), crach = String(f.cracha || ''); const tt = t0.toLowerCase(); if (nome.startsWith(tt) || nuit.startsWith(t) && t) return 0; if (nome.includes(tt) || (t && nuit.includes(t)) || proc.includes(t0) || crach.includes(t0)) return 1; return 2; };
          const l = base.filter(f => !t0 || peso(f) < 2).sort((a, b) => peso(a) - peso(b) || String(a.nome).localeCompare(String(b.nome), 'pt')).slice(0, 80);
          res.innerHTML = `<table class="tab"><thead><tr><th>Nome</th><th>NUIT / N.º</th><th>Carreira</th><th>Local de trabalho</th><th>Situação</th></tr></thead><tbody>${l.map(f => `<tr class="clic" data-id="${f.id}"><td><b>${R.esc(f.nome)}</b><br><small>${R.esc(f.cracha || '')}</small></td><td><small>${R.esc(f.nuit || '')}${f.nProcesso ? '<br>' + R.esc(f.nProcesso) : ''}</small></td><td>${R.esc(f.carreira || '')}</td><td>${R.esc(R.local(f))}</td><td>${R.etiquetaSituacao(f)}</td></tr>`).join('')}</tbody></table>${l.length ? '' : '<div class="vazio">Nenhum resultado para «' + R.esc(t0) + '» – experimente parte do nome, o NUIT ou o n.º de processo.</div>'}`;
          res.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => { escolhido = tr.dataset.id; fechar(escolhido); });
        };
        q.oninput = mostrar; mostrar();
      }
    }).then(v => resolve(v || escolhido));
  });
};
R.etiquetaSituacao = f => {
  const s = f.situacao || 'Activo';
  const cls = s === 'Activo' ? 'verde' : s === 'Destacado' ? 'azul' : ['Falecido', 'Expulso', 'Demitido', 'Abandono'].includes(s) ? 'verm' : s === 'Aposentado' ? 'ouro' : 'cinza';
  return `<span class="etiqueta ${cls}">${R.esc(s)}</span>`;
};

/* ---------------- Tabela com ordenação, paginação e exportação ---------------- */
R.tabela = function (el, op) {
  const st = { ord: op.ord || null, dir: op.dir || 1, pag: 0, tam: op.tam || 50 };
  const cols = op.cols;
  const valor = (c, r) => c.v ? c.v(r) : (c.f ? String(c.f(r)).replace(/<[^>]+>/g, '') : r[c.k]);
  function desenhar() {
    let linhas = op.linhas.slice();
    if (st.ord != null) {
      const c = cols[st.ord];
      linhas.sort((a, b) => { let x = valor(c, a), y = valor(c, b); if (x == null) x = ''; if (y == null) y = ''; if (typeof x === 'number' && typeof y === 'number') return (x - y) * st.dir; return String(x).localeCompare(String(y), 'pt', { numeric: true }) * st.dir; });
    }
    const total = linhas.length, npag = Math.max(1, Math.ceil(total / st.tam));
    if (st.pag >= npag) st.pag = npag - 1;
    const pagina = linhas.slice(st.pag * st.tam, (st.pag + 1) * st.tam);
    el.innerHTML = `<div class="tabela-env" style="${op.altura ? 'max-height:' + op.altura : ''}"><table class="tab"><thead><tr>${cols.map((c, i) => `<th data-i="${i}" class="${c.num ? 'num' : ''} ${st.ord === i ? (st.dir > 0 ? 'ord-asc' : 'ord-desc') : ''}" style="${c.w ? 'width:' + c.w : ''}">${R.esc(c.l)}</th>`).join('')}</tr></thead>
      <tbody>${pagina.map(r => `<tr ${op.aoClicar ? `class="clic" data-id="${R.esc(r.id)}"` : ''}>${cols.map(c => `<td class="${c.num ? 'num' : ''}" data-rotulo="${R.esc(c.l)}">${c.f ? c.f(r) : R.esc(r[c.k] == null ? '' : r[c.k])}</td>`).join('')}</tr>`).join('')}</tbody>
      ${op.rodape ? `<tfoot><tr>${op.rodape(linhas).map(v => `<td class="num">${v}</td>`).join('')}</tr></tfoot>` : ''}</table>
      ${total ? '' : `<div class="vazio">${op.vazio || 'Sem registos.'}</div>`}</div>
      <div class="paginacao"><span>${total} registo(s)${npag > 1 ? ` · página ${st.pag + 1} de ${npag}` : ''}</span>
      <span class="accoes">${npag > 1 ? `<button class="btn peq" data-p="-1" ${st.pag ? '' : 'disabled'}>‹ Anterior</button><button class="btn peq" data-p="1" ${st.pag < npag - 1 ? '' : 'disabled'}>Seguinte ›</button>` : ''}
      <select data-tam style="width:auto;padding:3px 6px">${[25, 50, 100, 250, 1000].map(n => `<option ${n === st.tam ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${op.exportar !== false ? `<button class="btn peq" data-exp>⬇ Excel</button><button class="btn peq" data-imp>🖨 Imprimir</button>` : ''}</span></div>`;
    el.querySelectorAll('th[data-i]').forEach(th => th.onclick = () => { const i = +th.dataset.i; if (st.ord === i) st.dir *= -1; else { st.ord = i; st.dir = 1; } desenhar(); });
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { st.pag += +b.dataset.p; desenhar(); });
    el.querySelector('[data-tam]').onchange = e => { st.tam = +e.target.value; st.pag = 0; desenhar(); };
    if (op.aoClicar) el.querySelectorAll('tbody tr[data-id]').forEach(tr => tr.onclick = e => { if (e.target.closest('button,a,input')) return; op.aoClicar(tr.dataset.id, e); });
    const exp = el.querySelector('[data-exp]');
    if (exp) exp.onclick = () => {
      const ecols = cols.filter(c => c.exp !== false);
      R.exportarExcel(op.nomeExport || 'SGRH-lista', [{ nome: op.folha || 'Lista', linhas: [ecols.map(c => c.l)].concat(linhas.map(r => ecols.map(c => { const v = valor(c, r); return v == null ? '' : v; }))) }]);
    };
    const imp = el.querySelector('[data-imp]');
    if (imp) imp.onclick = () => {
      const ecols = cols.filter(c => c.exp !== false);
      R.imprimir(R.cabecalhoDoc(op.tituloImpressao || op.nomeExport || 'Lista') + `<table><thead><tr><th>N.º</th>${ecols.map(c => `<th>${R.esc(c.l)}</th>`).join('')}</tr></thead><tbody>${linhas.map((r, i) => `<tr><td>${i + 1}</td>${ecols.map(c => `<td>${R.esc(valor(c, r) == null ? '' : valor(c, r))}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="peq">Emitido pelo SGRH-Marávia em ${R.fdh(R.agoraISO())} · ${linhas.length} registo(s)</p>`, op.nomeExport, ecols.length > 7);
    };
    if (op.aoDesenhar) op.aoDesenhar(el);
  }
  desenhar();
  return { actualizar: l => { op.linhas = l; st.pag = 0; desenhar(); } };
};

/* Tabela cruzada simples (para relatórios) */
R.cruzada = function (linhasArr, fLin, fCol, colsOrdem, linOrdem) {
  const m = {}; const cs = new Set(colsOrdem || []); const ls = new Set(linOrdem || []);
  for (const x of linhasArr) { const l = fLin(x) || '(não indicado)', c = fCol(x) || '(não indicado)'; ls.add(l); cs.add(c); m[l] = m[l] || {}; m[l][c] = (m[l][c] || 0) + 1; }
  return { m, cols: Array.from(cs), lins: Array.from(ls) };
};
R.htmlCruzada = function (cz, rotLin, comTotal = true) {
  const tc = {}; let tg = 0;
  const lins = cz.lins.filter(l => cz.m[l]);
  return `<table class="simples"><thead><tr><th>${R.esc(rotLin)}</th>${cz.cols.map(c => `<th class="num">${R.esc(c)}</th>`).join('')}${comTotal ? '<th class="num">Total</th>' : ''}</tr></thead><tbody>
  ${lins.map(l => { let t = 0; const tds = cz.cols.map(c => { const v = (cz.m[l] || {})[c] || 0; t += v; tc[c] = (tc[c] || 0) + v; return `<td class="num">${v || ''}</td>`; }).join(''); tg += t; return `<tr><td>${R.esc(l)}</td>${tds}${comTotal ? `<td class="num"><b>${t}</b></td>` : ''}</tr>`; }).join('')}
  </tbody>${comTotal ? `<tfoot><tr><td><b>Total</b></td>${cz.cols.map(c => `<td class="num"><b>${tc[c] || 0}</b></td>`).join('')}<td class="num"><b>${tg}</b></td></tr></tfoot>` : ''}</table>`;
};
R.cruzadaParaLinhas = function (cz, rotLin) {
  const out = [[rotLin].concat(cz.cols, ['Total'])];
  for (const l of cz.lins) { if (!cz.m[l]) continue; const vals = cz.cols.map(c => cz.m[l][c] || 0); out.push([l].concat(vals, [vals.reduce((a, b) => a + b, 0)])); }
  return out;
};

/* ---------------- Gráficos (cores e estilo do tema) ---------------- */
Object.defineProperty(R, 'CORES', { get: () => R.coresTema() });
R.graficos = [];
R.configurarGraficos = function () {
  if (!window.Chart) return;
  const d = Chart.defaults;
  d.font.family = '"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif'; d.font.size = 12;
  d.color = R.cssVar('--tinta-2'); d.borderColor = R.cssVar('--linha');
  d.plugins.legend.labels.usePointStyle = true; d.plugins.legend.labels.pointStyle = 'circle'; d.plugins.legend.labels.boxWidth = 8;
  d.plugins.tooltip.backgroundColor = R.cssVar('--tinta'); d.plugins.tooltip.titleColor = R.cssVar('--sup'); d.plugins.tooltip.bodyColor = R.cssVar('--sup');
  d.plugins.tooltip.padding = 10; d.plugins.tooltip.cornerRadius = 10; d.plugins.tooltip.displayColors = true; d.plugins.tooltip.boxPadding = 4;
  d.elements.bar.borderRadius = 6; d.elements.bar.borderSkipped = false; d.elements.arc.borderWidth = 2; d.elements.arc.borderColor = R.cssVar('--sup');
  d.elements.line.tension = .35; d.elements.point.radius = 3; d.animation.duration = 600;
  d.datasets.bar.maxBarThickness = 38; d.datasets.doughnut.cutout = '62%';
  d.scale.grid.color = R.cssVar('--linha'); d.scale.border.display = false; d.scale.ticks.color = R.cssVar('--tinta-3');
};
/* Rótulos nos gráficos: valor e percentagem em cada barra, sector ou ponto (desligável com
   options.plugins.rotulos = false; { pct: false } mostra só os valores). */
R.pluginRotulos = {
  id: 'rotulos',
  afterDatasetsDraw(ch, args, op) {
    if (op === false || (op && op.desligado)) return;
    const tipo = ch.config.type; if (tipo === 'radar' || tipo === 'scatter' || tipo === 'bubble') return;
    const g = ch.ctx; const comPct = !(op && op.pct === false);
    const empilhado = ch.options.scales && Object.values(ch.options.scales).some(e => e && e.stacked);
    const fmtPct = v => (Math.round(v * 10) / 10).toLocaleString('pt-PT') + '%';
    const fmtN = v => typeof v === 'number' ? (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('pt-PT') : (Math.round(v * 100) / 100).toLocaleString('pt-PT')) : v;
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    const tinta = R.cssVar('--tinta'), sup = R.cssVar('--sup');
    ch.data.datasets.forEach((ds, di) => {
      const meta = ch.getDatasetMeta(di); if (meta.hidden || !meta.visible) return;
      const vals = ds.data.map(v => typeof v === 'object' && v ? +(v.y ?? v.x ?? 0) : +v || 0);
      const total = vals.reduce((a, b) => a + Math.max(0, b), 0) || 1;
      const nPontos = vals.length;
      meta.data.forEach((el, i) => {
        const v = vals[i]; if (!v) return;
        if (tipo === 'doughnut' || tipo === 'pie' || tipo === 'polarArea') {
          const ang = el.endAngle - el.startAngle; if (ang < 0.28) return;
          const r = (el.innerRadius + el.outerRadius) / 2, a = (el.startAngle + el.endAngle) / 2;
          const x = el.x + Math.cos(a) * r, y = el.y + Math.sin(a) * r;
          g.font = '600 11.5px "Segoe UI",system-ui,sans-serif'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 3;
          g.fillText(fmtN(v), x, y - (comPct ? 7 : 0)); if (comPct) { g.font = '11px "Segoe UI",system-ui,sans-serif'; g.fillText(fmtPct(100 * v / total), x, y + 7); }
          g.shadowBlur = 0; return;
        }
        if (tipo === 'line') {
          if (nPontos > 24) return;
          g.font = '600 10.5px "Segoe UI",system-ui,sans-serif'; g.fillStyle = tinta;
          g.fillText(fmtN(v), el.x, el.y - 11); return;
        }
        if (tipo === 'bar') {
          const horiz = ch.options.indexAxis === 'y';
          let totCat = total;
          if (empilhado) totCat = ch.data.datasets.reduce((s, d2, k) => s + (ch.getDatasetMeta(k).hidden ? 0 : (+d2.data[i] || 0)), 0) || 1;
          const txt = fmtN(v) + (comPct ? ' (' + fmtPct(100 * v / totCat) + ')' : '');
          g.font = '600 10.5px "Segoe UI",system-ui,sans-serif';
          const w = g.measureText(txt).width;
          const tam = horiz ? Math.abs(el.x - el.base) : Math.abs(el.base - el.y);
          if (empilhado) {
            if ((horiz ? tam : el.width) < w + 6 || (horiz ? el.height : tam) < 14) { if ((horiz ? tam : el.width) < g.measureText(fmtN(v)).width + 4 || (horiz ? el.height : tam) < 12) return; g.fillStyle = '#fff'; g.fillText(fmtN(v), horiz ? (el.x + el.base) / 2 : el.x, horiz ? el.y : (el.y + el.base) / 2); return; }
            g.fillStyle = '#fff'; g.fillText(txt, horiz ? (el.x + el.base) / 2 : el.x, horiz ? el.y : (el.y + el.base) / 2); return;
          }
          g.fillStyle = tinta;
          if (horiz) { g.textAlign = 'left'; g.fillText(txt, el.x + 5, el.y); g.textAlign = 'center'; }
          else {
            if (w > el.width * 2.2 && nPontos > 6) { g.fillText(fmtN(v), el.x, el.y - 8); if (comPct && el.width > 26) { g.font = '10px "Segoe UI",system-ui,sans-serif'; g.fillStyle = R.cssVar('--tinta-3'); g.fillText(fmtPct(100 * v / totCat), el.x, el.y - 20); } }
            else g.fillText(txt, el.x, el.y - 8);
          }
        }
      });
    });
    g.restore();
  }
};
R.grafico = function (canvas, cfg, aoClicar) {
  if (!window.Chart || !canvas) return null;
  R.configurarGraficos();
  if (!R._rotulosReg) { Chart.register(R.pluginRotulos); R._rotulosReg = true; }
  cfg.options = cfg.options || {};
  cfg.options.layout = cfg.options.layout || {};
  if (cfg.options.layout.padding == null) cfg.options.layout.padding = cfg.type === 'bar' && cfg.options.indexAxis === 'y' ? { right: 70 } : cfg.type === 'bar' || cfg.type === 'line' ? { top: 26 } : 4;
  if (aoClicar) { cfg.options.onClick = (ev, els, ch) => { if (els.length) aoClicar(ch.data.labels[els[0].index], els[0], ch); }; cfg.options.onHover = (ev, els) => { ev.native.target.style.cursor = els.length ? 'pointer' : 'default'; }; }
  const ficha = cfg.ficha; delete cfg.ficha;
  const g = new Chart(canvas, cfg);
  if (ficha) g.$ficha = ficha; // ficha técnica (fonte, data, cálculo, universo)
  R.graficos.push(g);
  try { R.botaoFicha && R.botaoFicha(canvas); } catch (e) { }
  return g;
};
R.limparGraficos = () => { R.graficos.forEach(g => { try { g.destroy(); } catch (e) { } }); R.graficos = []; };
R.gradiente = (canvas, cor) => { const x = canvas.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, canvas.height || 300); g.addColorStop(0, cor); g.addColorStop(1, cor + '55'); return g; };

/* ---------------- Menu e encaminhamento ---------------- */
R.MENU = [
  ['Geral', [['#/painel', 'layout-dashboard', 'Painel'], ['#/funcionarios', 'users', 'Funcionários'], ['#/unidades', 'school', 'Escolas e Sectores'], ['#/mapa', 'map', 'Mapa do Distrito'], ['#/agenda', 'calendar-days', 'Agenda e Alertas'], ['#/mensagens', 'message-circle', 'Mensagens']]],
  ['Gestão de Pessoal', [['#/movimentos', 'repeat', 'Movimentos e Actos'], ['#/tramitacao', 'clipboard-list', 'Expediente e Tramitação'], ['#/assiduidade', 'clock', 'Férias, Faltas e Licenças'], ['#/processos', 'folder-open', 'Processos Individuais'], ['#/prova-vida', 'user-check', 'Prova de Vida'], ['#/previdencia', 'shield-plus', 'Previdência Social'], ['#/formacao', 'graduation-cap', 'Formação e Capacitação']]],
  ['Carreira e Desempenho', [['#/avaliacao', 'star', 'Avaliação do Desempenho'], ['#/carreira', 'trending-up', 'Progressão e Promoção'], ['#/aposentacoes', 'hourglass', 'Aposentações']]],
  ['Planificação e Relatórios', [['#/relatorios', 'chart-column', 'Relatórios e Estatísticas'], ['#/relatorio-rep', 'notebook-pen', 'Relatório Periódico', 'editar'], ['#/documentos', 'file-text', 'Documentos e Modelos'], ['#/verificar', 'qr-code', 'Verificar Documento'], ['#/evolucao', 'chart-line', 'Evolução do Efectivo'], ['#/planificacao', 'calculator', 'Planificação de Efectivos'], ['#/previsoes', 'telescope', 'Previsões e Necessidades'], ['#/qualidade', 'badge-check', 'Qualidade dos Dados']]],
  ['Conhecimento', [['#/biblioteca', 'library', 'Biblioteca'], ['#/regras', 'scale', 'Regras e Fontes Legais'], ['#/carreiras-historia', 'landmark', 'Carreiras: Antes e Agora'], ['#/glossario', 'book-open', 'Glossário e Ajuda'], ['#/sugestoes', 'message-square-plus', 'Sugestões']]],
  ['Administração', [['#/utilizadores', 'key-round', 'Utilizadores', 'maximo'], ['#/pedidos-acesso', 'user-plus', 'Pedidos de Acesso', 'admin'], ['#/auditoria', 'activity', 'Auditoria', 'maximo'], ['#/importar', 'download', 'Importar e Exportar', 'editar'], ['#/folhas', 'banknote', 'Folhas de Salários', 'editar'], ['#/remuneracoes', 'wallet', 'Remunerações', 'remuneracoes'], ['#/emitir', 'file-output', 'Emitir Documentos de Remuneração', 'remuneracoes'], ['#/salarios', 'piggy-bank', 'Gestão de Salários', 'editar'], ['#/financeiro', 'chart-line', 'Gestão Financeira', 'remuneracoes'], ['#/quadro', 'table-2', 'Quadro do Pessoal', 'maximo'], ['#/seguranca', 'shield-check', 'Monitorização de Segurança', 'maximo'], ['#/entrada-segura', 'fingerprint', 'Entrada Segura', 'editar'], ['#/copias', 'hard-drive-download', 'Cópias de Segurança', 'editar'], ['#/sincronizacao', 'refresh-ccw-dot', 'Sincronização', 'admin'], ['#/conferir', 'git-compare', 'Conferir Dados entre Aparelhos', 'admin'], ['#/configuracao', 'settings', 'Configuração', 'admin']]],
];
R.desenharMenu = function () {
  let fechados = {}; try { fechados = JSON.parse(localStorage.getItem('sgrh-menu') || '{}'); } catch (e) { }
  R.$('#menu').innerHTML = R.MENU.map(([g, itens]) => {
    const vis = itens.filter(i => !i[3] || R.pode(i[3]));
    if (!vis.length) return '';
    return `<div class="grupo ${fechados[g] ? 'fechado' : ''}" data-g="${R.esc(g)}">${g}${R.ic('chevron-down', 'p seta')}</div><div class="itens ${fechados[g] ? 'fechado' : ''}">` + vis.map(([h, ic, l]) => `<a href="${h}">${R.ic(ic)}<span>${l}</span></a>`).join('') + '</div>';
  }).join('');
  R.$$('#menu .grupo').forEach(g => g.onclick = () => { g.classList.toggle('fechado'); g.nextElementSibling.classList.toggle('fechado'); fechados[g.dataset.g] = g.classList.contains('fechado'); try { localStorage.setItem('sgrh-menu', JSON.stringify(fechados)); } catch (e) { } });
  R.$('#lateral-rodape').innerHTML = `${R.esc((R.cfg.instituicao || {}).sigla || 'SDEJT-Marávia')} · v${R.versao}${window.SGRH_WEB ? ' · versão Web' : ''}<br>Desenvolvido por Alberto Adélia Manhice`;
  // 2.14.1 (pedido 44): o rodapé abre «Sobre o SGRH-Marávia»
  const rod = R.$('#lateral-rodape');
  rod.style.cursor = 'pointer'; rod.title = 'Sobre o SGRH-Marávia'; rod.onclick = () => R.sobreMaravia();
};
// 2.14.1 (pedido 44) – «Sobre o SGRH-Marávia» para todos os utilizadores
R.partilharAplicacao = async function () {
  const url = 'https://albertoadelia.github.io/sgrh-maravia/';
  const dados = { title: 'SGRH-Marávia', text: 'Sistema de Gestão de Recursos Humanos do SDEJT de Marávia.', url };
  if (window.isSecureContext && navigator.share) {
    try { await navigator.share(dados); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  let copiou = false;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try { await navigator.clipboard.writeText(url); copiou = true; } catch (e) { }
  }
  if (!copiou) {
    const campo = document.createElement('textarea');
    campo.value = url; campo.setAttribute('readonly', ''); campo.style.position = 'fixed'; campo.style.opacity = '0';
    document.body.appendChild(campo); campo.select();
    try { copiou = document.execCommand('copy'); } catch (e) { }
    campo.remove();
  }
  if (copiou) R.aviso('Ligação pública do SGRH-Marávia copiada.', 'ok');
  else R.modal({ titulo: 'Partilhar o SGRH-Marávia', largura: 'estreito',
    corpo: `<p>Não foi possível copiar automaticamente. Pode seleccionar esta ligação pública:</p><input readonly value="${url}">`,
    botoes: [{ l: 'Fechar', v: null }] });
};
R.sobreMaravia = function () {
  const corpo = `<p style="margin-top:0"><b>SGRH-Marávia</b> — Sistema de Gestão de Recursos Humanos do Serviço Distrital de Educação, Juventude e Tecnologia (SDEJT) de Marávia, província de Tete, Moçambique.</p>
  <p><b>Finalidade.</b> Manter o cadastro do pessoal docente e não docente, a carreira, a assiduidade, as remunerações, o processo individual e os documentos oficiais de cada funcionário, com os dados no computador da própria repartição e sincronização entre computadores — mesmo sem Internet.</p>
  <p><b>Missão.</b> Dar à direcção e às escolas informação do pessoal rigorosa, actual e segura, no computador de quem trabalha. <b>Visão.</b> Ser a referência de gestão de pessoal ao nível distrital, simples de usar e sem serviços pagos. <b>Valores.</b> Rigor legal, privacidade e reserva, trabalho sem Internet, segurança, simplicidade.</p>
  <p class="mudo">Pilares: os dados ficam nesta repartição; cifra local dos ficheiros; auditoria das operações; cópias diárias cifradas e verificadas; actualizações assinadas (Ed25519) com retorno à versão anterior se a nova não arrancar; acessos reservados (Previdência Social, Saúde e Remunerações) com contagens para quem não tem o acesso.</p>
  <p>Autor e programação: <b>Alberto Adélia Manhice</b>. Versão ${R.versao} — «O Que Há de Novo» no menu do utilizador. Bibliotecas gratuitas embutidas (Chart.js, ExcelJS, JSZip, Leaflet, PDF.js, SheetJS, Tesseract.js): nomes, versões e licenças no SBOM.txt que acompanha o código-fonte; janela própria com Wails (MIT).</p>`;
  return R.modal({ titulo: 'Sobre o SGRH-Marávia', largura: 'estreito', corpo, botoes: [{ l: 'Fechar', v: null }, { l: 'Partilhar Ligação Pública', acc: () => R.partilharAplicacao() }, { l: 'O Que Há de Novo', acc: () => setTimeout(() => R.mostrarNovidades(), 60) }] });
};
R.rota = function (padrao, fn) { R.rotas.push({ re: new RegExp('^' + padrao.replace(/:(\w+)/g, '([^/]+)') + '$'), fn }); };
R.irPara = h => { if (location.hash === h) R.encaminhar(); else location.hash = h; };
R._nav = 0;
R.encaminhar = async function () {
  const h = location.hash || '#/painel';
  const nav = ++R._nav; // 2.7 – páginas antigas que ainda estão a carregar não mexem na página nova
  R._abortNav && R._abortNav.abort(); R._abortNav = new AbortController();
  R.limparGraficos();
  if (R.mapaActivo) { try { R.mapaActivo.remove(); } catch (e) { } R.mapaActivo = null; }
  const base = h.split('?')[0];
  R.$$('#menu a').forEach(a => { const hr = a.getAttribute('href'); a.classList.toggle('activo', base === hr || base.startsWith(hr + '/') || (hr === '#/funcionarios' && base.startsWith('#/funcionario/')) || (hr === '#/unidades' && base.startsWith('#/unidade/')) || (hr === '#/avaliacao' && base.startsWith('#/avaliacao/'))); });
  const el = R.$('#conteudo');
  const [caminho, qs] = h.slice(1).split('?');
  R.q = new URLSearchParams(qs || '');
  for (const r of R.rotas) {
    const m = r.re.exec(caminho);
    if (m) {
      // 2.14.2 (83): a posição de deslocamento guarda-se e repõe-se quando a MESMA página se
      // redesenha (gravar, filtrar, fechar janelas); só volta ao topo quando se muda de página
      const mesmaPagina = R._ultimaRota === caminho;
      R._ultimaRota = caminho;
      const posAnterior = el.scrollTop;
      try { R.registarNavegacao(h); await r.fn(el, ...m.slice(1).map(decodeURIComponent)); if (nav !== R._nav) return; el.scrollTop = mesmaPagina ? Math.min(posAnterior, Math.max(0, el.scrollHeight - el.clientHeight)) : 0; R.navegacaoPagina(el, base); R.iconizar(el); R.contarNumeros(el); el.classList.remove('pagina-entra'); void el.offsetWidth; el.classList.add('pagina-entra'); }
      catch (e) { if (nav !== R._nav || e.name === 'AbortError' || e.cancelado) return; R.erro(e); el.innerHTML = `<div class="caixa-info perigo">Ocorreu um erro ao abrir esta página: ${R.esc(e.message)}</div>`; }
      return;
    }
  }
  el.innerHTML = '<div class="vazio">Página não encontrada.</div>';
};
/* 2.5 – Navegação: caminho da página (Grupo › Página › Ficha) e botão «Voltar» em todas as páginas */
R._pilhaNav = [];
R.registarNavegacao = function (h) {
  const p = R._pilhaNav;
  if (p.length > 1 && p[p.length - 2] === h) p.pop(); // voltou atrás
  else if (p[p.length - 1] !== h) p.push(h);
  if (p.length > 60) p.splice(0, p.length - 60);
};
R.itemMenuDe = function (base) {
  let melhor = null;
  R.MENU.forEach(([g, l]) => l.forEach(([h, ic, t]) => {
    const ok = base === h || base.startsWith(h + '/') || (h === '#/funcionarios' && base.startsWith('#/funcionario/')) || (h === '#/unidades' && base.startsWith('#/unidade/'));
    if (ok && (!melhor || h.length > melhor.h.length)) melhor = { g, h, ic, t };
  }));
  return melhor;
};
R.voltar = function () {
  const p = R._pilhaNav;
  if (p.length > 1) { history.back(); return; }
  const it = R.itemMenuDe((location.hash || '#/painel').split('?')[0]);
  R.irPara(it && it.h !== (location.hash || '').split('?')[0] ? it.h : '#/painel');
};
R.navegacaoPagina = function (el, base) {
  const tit = el.querySelector('.cab-pagina .tit');
  if (!tit || tit.querySelector('.nav-pagina')) return;
  const it = R.itemMenuDe(base);
  const h1 = tit.querySelector('h1');
  const sub = it && base !== it.h && h1 ? h1.textContent.trim() : '';
  // tirar as ligações «‹ …» antigas de cada página (ficam no caminho)
  Array.from(tit.children).forEach(c => { if ((c.tagName === 'A' && /^\s*‹/.test(c.textContent)) || c.classList.contains('migalhas')) c.remove(); });
  const inicio = base === '#/painel';
  const nav = document.createElement('div');
  nav.className = 'nav-pagina nao-titular';
  nav.innerHTML = `${inicio ? '' : `<button type="button" class="btn-voltar" title="Voltar à página anterior (Alt+←)">${R.ic('chevron-left', 'p')} Voltar</button>`}
    <span class="migalhas"><a href="#/painel">${R.ic('house', 'p')}</a>${it ? `${R.ic('chevron-right', 'p')}<span>${R.esc(it.g)}</span>${R.ic('chevron-right', 'p')}<a href="${it.h}">${R.esc(it.t)}</a>` : ''}${sub ? `${R.ic('chevron-right', 'p')}<span class="actual">${R.esc(sub)}</span>` : ''}</span>`;
  const b = nav.querySelector('.btn-voltar'); if (b) b.onclick = R.voltar;
  tit.insertBefore(nav, tit.firstChild);
  // 2.14 – H3: «Voltar» sempre à mão – ao descer na página aparece um botão fixo (ex.: Documentos e Modelos)
  if (!inicio) {
    let fx = document.querySelector('.voltar-fixo');
    if (!fx) { fx = document.createElement('button'); fx.type = 'button'; fx.className = 'voltar-fixo'; fx.title = 'Voltar à página anterior (Alt+←)'; fx.innerHTML = R.ic('chevron-left', 'p') + ' Voltar'; fx.onclick = () => R.voltar(); document.body.appendChild(fx); }
    const cont = el; const ver = () => fx.classList.toggle('visivel', cont.scrollTop > 160 || window.scrollY > 160);
    if (!cont._voltarFixo) { cont._voltarFixo = true; cont.addEventListener('scroll', ver, { passive: true }); window.addEventListener('scroll', ver, { passive: true }); }
    ver();
  } else { const fx = document.querySelector('.voltar-fixo'); if (fx) fx.classList.remove('visivel'); }
};
/* 2.14.2 (50): números a contar nos indicadores – desligado com «Reduzir animações» */
R.contarNumeros = function (raiz) {
  if (!raiz || !raiz.querySelectorAll || document.documentElement.classList.contains('menos-animacoes')) return;
  raiz.querySelectorAll('.kpi .val').forEach(el => {
    const t = el.textContent || '';
    const n = parseFloat(t.replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
    if (!isFinite(n) || !/^[\d\s.,%]+$/.test(t)) return;
    const dec = t.includes(',') ? (t.split(',')[1] || '').replace(/\D/g, '').length : 0;
    const t0 = performance.now(), dur = 550;
    const fmt = v => v.toLocaleString('pt-PT', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const passo = agora => { const k = Math.min(1, (agora - t0) / dur); if (k >= 1) { el.textContent = t; return; } el.textContent = fmt(n * (1 - Math.pow(1 - k, 3))); requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  });
};
R.PALAVRAS_MIN = ['e', 'de', 'do', 'da', 'dos', 'das', 'em', 'a', 'o', 'as', 'os', 'por', 'para', 'com', 'no', 'na', 'nos', 'nas', 'ao', 'aos', 'à', 'às', 'ou', 'sem', 'um', 'uma', 'num', 'numa', 'nuns', 'numas', 'pelo', 'pela', 'pelos', 'pelas', 'dum', 'duma'];
R.tituloPag = s => /</.test(s) ? s : String(s).split(' ').map((w, i, arr) => { if (!w || /[A-ZÀ-Ý]/.test(w.slice(1)) || /^[a-z]-/.test(w) || /^n\.|^\d|^[(\[]?[a-z]{1,2}\.$/.test(w) || /^https?:/.test(w)) return w; if (i > 0 && !/^\d+[.)]$/.test(arr[i - 1]) && R.PALAVRAS_MIN.includes(w.toLowerCase())) return w.toLowerCase(); const k = w.search(/[a-zA-Zà-ýÀ-Ý]/); return k < 0 ? w : w.slice(0, k) + w.charAt(k).toUpperCase() + w.slice(k + 1); }).join(' ');
/* Maiúsculas iniciais nos títulos da interface (cabeçalhos, separadores, rótulos de indicadores, cabeçalhos de tabelas). */
R.SEL_TITULOS = 'h1,h2,h3,h4,legend,.kpi .rot,.separadores a,.m-cab h2,.modal-cab h2,.modal h2,th,.grupo,#menu a span,.cartao-kanban b,.coluna-kanban h4,.pill-sel button,.barra-filtros > label';
R.titularizar = function (raiz) {
  if (!raiz || !raiz.querySelectorAll) return;
  raiz.querySelectorAll(R.SEL_TITULOS).forEach(el => {
    if (el.closest('[contenteditable], .doc, .doc-editavel, .nao-titular')) return;
    el.childNodes.forEach(n => { if (n.nodeType === 3 && n.nodeValue.trim().length > 1 && n.nodeValue.length < 90 && !/\?\s*$/.test(n.nodeValue)) { const v = R.tituloPag(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } });
  });
};
(function () { let t = null; const obs = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { R.titularizar(document.body); }, 30); }); document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { childList: true, subtree: true })); })();
R.cabPagina = (titulo, sub, accoes = '', migalhas) => `<div class="cab-pagina"><div class="tit">${migalhas ? `<div class="migalhas">${migalhas.map(([h, l]) => `<a href="${h}">${R.esc(l)}</a>${R.ic('chevron-right', 'p')}`).join('')}</div>` : ''}<h1>${R.tituloPag(titulo)}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="accoes">${accoes}</div></div>`;
R.fonte = (texto) => `<div class="fonte">${R.ic('info', 'p')}<span>${texto || 'Fonte: base de dados do SGRH-Marávia'} · actualizado em ${R.fdh(R.agoraISO().slice(0, 16))}</span></div>`;

/* Paleta de comandos (Ctrl+K) */
R.paletaComandos = function () {
  const itens = [];
  R.MENU.forEach(([g, l]) => l.filter(i => !i[3] || R.pode(i[3])).forEach(([h, ic, t]) => itens.push({ h, ic, t, g })));
  if (R.pode('editar')) itens.push({ h: '#/funcionario/novo', ic: 'plus', t: 'Novo funcionário', g: 'Acções' });
  itens.push({ h: '#tema', ic: 'palette', t: 'Mudar tema de cores', g: 'Acções' }, { h: '#perfil', ic: 'user', t: 'O meu perfil e fotografia', g: 'Acções' });
  R.modal({
    titulo: 'Ir para…', largura: 'estreito', fecharFora: true, botoes: [],
    corpo: `<div class="paleta-comandos"><input id="pc-q" placeholder="Escreva um módulo, acção ou nome de funcionário…"><div class="res" id="pc-r" style="margin-top:8px;max-height:380px;overflow:auto"></div></div>`,
    aoAbrir: (m, fechar) => {
      const q = m.querySelector('#pc-q'), res = m.querySelector('#pc-r'); let sel = 0, l = [];
      const ir = x => { fechar(null); if (x.h === '#tema') R.escolherTema(); else if (x.h === '#perfil') R.meuPerfil(); else R.irPara(x.h); };
      const des = () => {
        const t = R.semAcento(q.value);
        l = itens.filter(x => !t || R.semAcento(x.t + ' ' + x.g).includes(t)).slice(0, 12);
        if (t.length >= 2) R.dados.funcionarios.filter(f => R.semAcento(f.nome + ' ' + (f.cracha || '')).includes(t)).slice(0, 6).forEach(f => l.push({ h: '#/funcionario/' + f.id, ic: 'user', t: f.nome, g: f.carreira || 'Funcionário' }));
        sel = Math.min(sel, Math.max(0, l.length - 1));
        res.innerHTML = l.map((x, i) => `<a href="${x.h}" class="${i === sel ? 'sel' : ''}" data-i="${i}">${R.ic(x.ic)}<span><b>${R.esc(x.t)}</b><br><small>${R.esc(x.g)}</small></span></a>`).join('') || '<div class="vazio">Nada encontrado</div>';
        res.querySelectorAll('a').forEach(a => a.onclick = e => { e.preventDefault(); ir(l[+a.dataset.i]); });
      };
      q.oninput = () => { sel = 0; des(); };
      q.onkeydown = e => { if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, l.length - 1); des(); e.preventDefault(); } if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); des(); e.preventDefault(); } if (e.key === 'Enter' && l[sel]) ir(l[sel]); };
      des();
    }
  });
};
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && R.eu) { e.preventDefault(); R.paletaComandos(); } });

/* ---------------- Pesquisa global ---------------- */
R.ligarPesquisa = function () {
  const q = R.$('#pesquisa-global'), res = R.$('#pesquisa-resultados');
  let sel = 0, lista = [];
  const mostrar = () => {
    const t = R.semAcento(q.value.trim());
    if (t.length < 2) { res.classList.add('oculto'); return; }
    lista = R.dados.funcionarios.filter(f => R.semAcento([f.nome, f.cracha, f.nuit, f.nProcesso, f.bi].join(' ')).includes(t)).slice(0, 12);
    sel = 0;
    res.innerHTML = lista.length ? lista.map((f, i) => `<a href="#/funcionario/${f.id}" class="${i === sel ? 'sel' : ''}"><div class="foto" style="width:32px;height:36px;font-size:13px">${R.iniciais(f.nome)}</div><div><b>${R.esc(f.nome)}</b><br><small>${R.esc(f.carreira || '')} · ${R.esc(R.local(f))}</small></div><span style="margin-left:auto">${R.etiquetaSituacao(f)}</span></a>`).join('') : '<div class="vazio">Nenhum funcionário encontrado</div>';
    res.classList.remove('oculto');
  };
  q.oninput = mostrar;
  q.onkeydown = e => {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, lista.length - 1); } else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); }
    else if (e.key === 'Enter' && lista[sel]) { R.irPara('#/funcionario/' + lista[sel].id); q.value = ''; res.classList.add('oculto'); return; }
    else if (e.key === 'Escape') { res.classList.add('oculto'); return; } else return;
    res.querySelectorAll('a').forEach((a, i) => a.classList.toggle('sel', i === sel)); e.preventDefault();
  };
  res.onclick = () => { q.value = ''; res.classList.add('oculto'); };
  document.addEventListener('click', e => { if (!e.target.closest('.pesquisa-global')) res.classList.add('oculto'); });
};
R.iniciais = n => String(n || '?').split(/\s+/).filter(Boolean).map(p => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
R.fotoHtml = (f, tam) => f.foto ? `<div class="foto redonda" ${tam ? `style="width:${tam}px;height:${tam}px"` : ''}><img src="/anexos/${R.esc(f.foto)}" alt="" loading="lazy"></div>` : `<div class="foto redonda" ${tam ? `style="width:${tam}px;height:${tam}px;font-size:${Math.round(tam / 2.6)}px"` : ''}>${R.iniciais(f.nome)}</div>`;

/* ---------------- Alertas ---------------- */
R.actualizarAlertas = function () {
  const a = R.calcAlertas();
  R.alertas = a;
  // 2.5 – o sino mostra só os alertas reais (sem aniversários nem prova de vida, que têm ícone próprio), com a cor do mais grave
  const reais = a.filter(x => x.n >= 2 && x.cat !== 'Prova de vida');
  const el = R.$('#n-alertas');
  if (el) { el.textContent = reais.length; el.classList.toggle('oculto', !reais.length); el.classList.toggle('grave', reais.some(x => x.n >= 3)); el.title = `${reais.filter(x => x.n >= 3).length} urgente(s), ${reais.filter(x => x.n === 2).length} a acompanhar`; }
  try {
    const an = R.aniversariantes(7);
    const na = R.$('#n-aniversarios'); if (na) { const hoje = an.filter(x => x.dias === 0).length; na.textContent = hoje || an.length; na.classList.toggle('oculto', !an.length); na.classList.toggle('hoje', !!hoje); }
    const pv = a.find(x => x.cat === 'Prova de vida' && x.falta != null);
    const np = R.$('#n-provavida'); if (np) { const f = pv ? pv.falta : 0; np.textContent = f; np.classList.toggle('oculto', !f); }
  } catch (e) { }
  R.actualizarMensagens && R.actualizarMensagens();
};
/* aniversariantes dos próximos «dias» dias (0 = hoje) */
R.aniversariantes = function (dias = 7) {
  const hoje = R.hoje(), ano = +hoje.slice(0, 4);
  return (R.dados.funcionarios || []).filter(R.activo).filter(f => f.dataNasc && f.dataNasc.length >= 10).map(f => {
    const md = f.dataNasc.slice(5, 10); let d = ano + '-' + md; if (d < hoje) d = (ano + 1) + '-' + md;
    return { f, data: d, dias: R.diasAte(d), idade: +d.slice(0, 4) - +f.dataNasc.slice(0, 4) };
  }).filter(x => x.dias != null && x.dias <= dias).sort((a, b) => a.dias - b.dias || a.f.nome.localeCompare(b.f.nome));
};
R.janelaAniversarios = function () {
  const l = R.aniversariantes(30);
  const lin = x => `<a class="alerta-item ${x.dias === 0 ? 'festa' : ''}" href="#/funcionario/${x.f.id}">${R.fotoHtml(x.f, 34)}<span><small>${x.dias === 0 ? 'Hoje' : x.dias === 1 ? 'Amanhã' : R.DIAS_SEMANA[new Date(x.data + 'T12:00').getDay()] + ', ' + R.fd(x.data)}</small><br>${R.esc(x.f.nome)} – faz ${x.idade} anos${x.f.unidadeId && R.porId('unidades', x.f.unidadeId) ? ' · ' + R.esc(R.porId('unidades', x.f.unidadeId).nome) : ''}</span></a>`;
  const g = [['Hoje', l.filter(x => x.dias === 0)], ['Próximos 7 dias', l.filter(x => x.dias > 0 && x.dias <= 7)], ['Até 30 dias', l.filter(x => x.dias > 7)]].filter(x => x[1].length);
  return R.modal({ titulo: 'Aniversariantes', largura: 'largo', fecharFora: true, corpo: g.length ? g.map(([t, xs]) => `<h4 class="grupo-alertas">${t} <span class="mudo">(${xs.length})</span></h4><div class="lista-alertas">${xs.map(lin).join('')}</div>`).join('') : '<div class="vazio">Nenhum aniversário nos próximos 30 dias.</div>', aoAbrir: (m, fechar) => m.querySelectorAll('a').forEach(a => a.addEventListener('click', () => fechar(null))) });
};
/* janela dos alertas agrupada por gravidade e categoria */
R.janelaAlertas = function () {
  const a = (R.alertas || []);
  const niveis = [[3, 'Urgente', 'perigo'], [2, 'A acompanhar', 'aviso'], [1, 'Informação', 'info']];
  const corpo = a.length ? `<div class="resumo-alertas">${niveis.map(([n, t, c]) => `<span class="pilula ${c}">${a.filter(x => (x.n >= 3 ? 3 : x.n) === n).length} ${t.toLowerCase()}</span>`).join('')}</div>` + niveis.map(([n, t, c]) => {
    const xs = a.filter(x => (x.n >= 3 ? 3 : x.n) === n); if (!xs.length) return '';
    const cats = {}; xs.forEach(x => (cats[x.cat] = cats[x.cat] || []).push(x));
    return `<h4 class="grupo-alertas ${c}">${t} <span class="mudo">(${xs.length})</span></h4>` + Object.keys(cats).map(k => `<details class="cat-alertas" ${n >= 2 ? 'open' : ''}><summary>${R.esc(k)} <span class="mudo">(${cats[k].length})</span></summary>${R.htmlAlertas(cats[k], 200)}</details>`).join('');
  }).join('') : R.htmlAlertas([]);
  return R.modal({ titulo: 'Alertas e Prazos', largura: 'largo', fecharFora: true, corpo, aoAbrir: (m, fechar) => m.querySelectorAll('a').forEach(x => x.addEventListener('click', () => fechar(null))) });
};
R.htmlAlertas = (lista, max = 50) => lista.length ? `<div class="lista-alertas">${lista.slice(0, max).map(a => `<a class="alerta-item ${a.cls}" href="${a.f ? '#/funcionario/' + a.f : (a.rota || '#/agenda')}"><span class="ic">${R.ic(R.EMOJI_IC[a.ic] || 'info')}</span><span><small>${R.esc(a.cat)}</small><br>${R.esc(a.t)}</span></a>`).join('')}${lista.length > max ? `<a href="#/agenda" class="mudo">… mais ${lista.length - max} alertas</a>` : ''}</div>` : '<div class="vazio">Sem alertas de momento. ✔</div>';

/* 2.4 – Ajuda contextual (F1): explica a página aberta, os atalhos e leva ao Glossário e Ajuda */
R.ajudaContextual = function () {
  const cab = R.$('#conteudo .cab-pagina') || document.querySelector('.cab-pagina');
  const tit = cab && cab.querySelector('h1') ? cab.querySelector('h1').textContent.trim() : 'SGRH-Marávia';
  const sub = cab && cab.querySelector('.tit > p') ? cab.querySelector('.tit > p').textContent.trim() : '';
  const ngraf = document.querySelectorAll('#conteudo canvas').length;
  return R.modal({
    titulo: 'Ajuda – ' + tit, largura: 'largo', fecharFora: true,
    corpo: `${sub ? `<p style="margin-top:0;line-height:1.5">${R.esc(sub)}</p>` : '<p style="margin-top:0">Escolha uma área no menu à esquerda.</p>'}
      ${ngraf ? `<div class="caixa-info">${R.ic('info', 'p')} Cada gráfico tem o botão ⓘ com a <b>ficha técnica</b>: fonte, data e forma de cálculo. No Word e no Excel os gráficos são do próprio Office e podem ser editados.</div>` : ''}
      <h4 style="margin:12px 0 4px">Atalhos do teclado</h4><table class="tab"><tbody><tr><td><kbd>F1</kbd></td><td>Esta ajuda</td></tr><tr><td><kbd>Ctrl</kbd>+<kbd>K</kbd></td><td>Procurar páginas, funcionários e comandos</td></tr><tr><td><kbd>Ctrl</kbd>+<kbd>L</kbd></td><td>Bloquear o ecrã</td></tr><tr><td><kbd>Ctrl</kbd>+<kbd>roda do rato</kbd></td><td>Aumentar ou diminuir o tamanho (na janela do programa)</td></tr></tbody></table>`,
    botoes: [{ l: 'Glossário e Ajuda', acc: () => { location.hash = '#/glossario'; } }, { l: 'Fechar', v: null }]
  });
};
document.addEventListener('keydown', e => { if (e.key === 'F1' && R.eu) { e.preventDefault(); if (!document.querySelector('#modais .fundo-modal')) R.ajudaContextual(); } });

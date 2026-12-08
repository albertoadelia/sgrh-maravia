/* SGRH-Marávia 2.0 – Mapa do distrito (Leaflet): distrito, postos administrativos,
   localidades e escolas. Limites em GeoJSON ou Shapefile (SHP em ZIP). */
'use strict';

R.carregarCamadas = async function (forcar) {
  if (R._camadas && !forcar) return R._camadas;
  R._camadas = await R.api('/api/mapas');
  return R._camadas;
};
R.nomeArea = ft => { const p = ft.properties || {}; return p.nome || p.NOME || p.Nome || p.name || p.NAME || p.shapeName || p.ADM4_PT || p.ADM3_PT || p.LOCALIDADE || p.Localidade || ''; };

/* Ponto-em-polígono (lon, lat) para Polygon e MultiPolygon */
R.pontoEmArea = function (lon, lat, geom) {
  const dentroAnel = (anel) => { let d = false; for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) { const [xi, yi] = anel[i], [xj, yj] = anel[j]; if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi)) d = !d; } return d; };
  const poli = c => dentroAnel(c[0]) && !c.slice(1).some(dentroAnel);
  if (!geom) return false;
  if (geom.type === 'Polygon') return poli(geom.coordinates);
  if (geom.type === 'MultiPolygon') return geom.coordinates.some(poli);
  return false;
};

/* Área de cada unidade: por coordenadas (preferencial) ou pelo nome registado na ficha da escola. */
R.areaDaUnidade = function (u, fc, campo) {
  if (!u) return '';
  if (u.lat != null && u.lon != null && u.lat !== '' && fc) {
    for (const ft of fc.features) if (R.pontoEmArea(+u.lon, +u.lat, ft.geometry)) return R.nomeArea(ft);
  }
  return u[campo] || '';
};

R.INDICADORES_MAPA = [
  ['efectivo', 'Efectivo activo', fs => fs.length],
  ['docentes', 'Pessoal docente', fs => fs.filter(R.eDocente).length],
  ['mulheres', 'Mulheres (%)', fs => fs.length ? Math.round(100 * fs.filter(f => f.sexo === 'F').length / fs.length) : 0, '%'],
  ['aposentacoes', 'Aposentações em 5 anos', fs => fs.filter(f => { const d = R.diasAte(R.dataAposentacao(f)); return d != null && d <= 5 * 365; }).length],
  ['escolas', 'Escolas com pessoal', (fs) => new Set(fs.map(f => f.unidadeId)).size],
];

R.mapaCartao = async function (el, op = {}) {
  if (!el || !window.L) return;
  let camadas;
  try { camadas = await R.carregarCamadas(); } catch (e) { el.innerHTML = '<div class="vazio">Mapa indisponível.</div>'; return; }
  const parse = k => { try { return camadas[k] ? (typeof camadas[k] === 'string' ? JSON.parse(camadas[k]) : camadas[k]) : null; } catch (e) { return null; } };
  const g = { distrito: parse('distrito'), postos: parse('postos'), localidades: parse('localidades'), contexto: parse('contexto'), escolas: parse('escolas') };
  // 2.5 – só as localidades (e postos) de Marávia: o centro de cada área tem de estar dentro do distrito
  ['localidades', 'postos'].forEach(k => { if (g[k] && g.distrito) g[k] = R.soDoDistrito(g[k], g.distrito); });
  const st = Object.assign({ nivel: 'postos', ind: 'efectivo', fundo: 'nenhum', escolas: true }, R.estado.mapa || {}, op.estado || {});
  if (st.nivel === 'localidades' && !g.localidades) st.nivel = 'postos';
  const fs = R.dados.funcionarios.filter(R.activo);
  const porUn = {}; fs.forEach(f => (porUn[f.unidadeId] = porUn[f.unidadeId] || []).push(f));
  const ind = R.INDICADORES_MAPA.find(i => i[0] === st.ind) || R.INDICADORES_MAPA[0];
  const campoU = st.nivel === 'localidades' ? 'localidade' : 'postoAdministrativo';
  const fc = st.nivel === 'distrito' ? g.distrito : g[st.nivel];
  const valores = {}; const funcArea = {};
  if (fc) for (const ft of fc.features) { funcArea[R.chave(R.nomeArea(ft))] = []; }
  for (const u of R.dados.unidades) {
    const area = st.nivel === 'distrito' ? (fc && fc.features[0] ? R.nomeArea(fc.features[0]) : 'Marávia') : R.areaDaUnidade(u, fc, campoU);
    const k = R.chave(area); if (!k || !(k in funcArea)) continue;
    funcArea[k].push(...(porUn[u.id] || []));
  }
  if (st.nivel === 'distrito' && fc) funcArea[R.chave(R.nomeArea(fc.features[0]))] = fs;
  Object.keys(funcArea).forEach(k => valores[k] = ind[2](funcArea[k]));
  const max = Math.max(1, ...Object.values(valores));
  const p2 = R.cssVar('--p2') || '#13684b';
  const cor = v => { const t = v / max; return `color-mix(in srgb, ${p2} ${Math.round(12 + 78 * t)}%, white)`; };
  const corHex = v => { const t = v / max; const c = p2.replace('#', ''); const r = parseInt(c.slice(0, 2), 16), gg = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16); const m = x => Math.round(255 - (255 - x) * (0.12 + 0.78 * t)); return `rgb(${m(r)},${m(gg)},${m(b)})`; };

  if (!el.isConnected) return;
  el.innerHTML = '';
  const mapa = L.map(el, { zoomSnap: 0.25, zoomControl: true, attributionControl: true, preferCanvas: true, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }) /* 2.18.0: sem animações internas – eram a origem do erro «_leaflet_pos» quando a página muda */.setView([-15.05, 31.95], 8);
  R.mapaActivo = mapa;
  // 2.17.0: ao mudar de página a meio de uma animação, o Leaflet tentava mexer num mapa já retirado
  // («Cannot read properties of undefined (reading '_leaflet_pos')»): o mapa pára e é desmontado.
  window.addEventListener('hashchange', () => { try { mapa.stop(); mapa.off(); mapa.remove(); } catch (e) { } if (R.mapaActivo === mapa) R.mapaActivo = null; }, { once: true });
  if (st.fundo === 'osm') L.tileLayer((window.SGRH_MOSAICOS || {}).osm || '/mosaicos/osm/{z}/{x}/{y}', { maxZoom: 18, attribution: '© colaboradores do OpenStreetMap' }).addTo(mapa);
  if (st.fundo === 'satelite') L.tileLayer((window.SGRH_MOSAICOS || {}).satelite || '/mosaicos/satelite/{z}/{x}/{y}', { maxZoom: 18, attribution: '© Esri' }).addTo(mapa);
  if (g.contexto) L.geoJSON(g.contexto, { style: { color: R.cssVar('--tinta-3'), weight: 1, fillColor: R.cssVar('--sup2'), fillOpacity: st.fundo === 'nenhum' ? 0.6 : 0.1, dashArray: '3 3' }, onEachFeature: (ft, ly) => ly.bindTooltip(R.nomeArea(ft), { sticky: true }) }).addTo(mapa);
  let limites = null;
  if (fc) {
    limites = L.geoJSON(fc, {
      style: ft => ({ color: R.cssVar('--hero1') || '#0d4a36', weight: st.nivel === 'distrito' ? 3 : 1.6, fillColor: corHex(valores[R.chave(R.nomeArea(ft))] || 0), fillOpacity: 0.78 }),
      onEachFeature: (ft, ly) => {
        const nome = R.nomeArea(ft), k = R.chave(nome), lst = funcArea[k] || [];
        const escolas = R.dados.unidades.filter(u => (st.nivel === 'distrito') || R.chave(R.areaDaUnidade(u, fc, campoU)) === k);
        ly.bindTooltip(`<b>${R.esc(nome)}</b><br>${ind[1]}: <b>${valores[k] ?? 0}${ind[3] || ''}</b>`, { sticky: true });
        ly.bindPopup(`<b style="font-size:14px">${R.esc(nome)}</b><br><small>${({ distrito: 'Distrito', postos: 'Posto Administrativo', localidades: 'Localidade' })[st.nivel]}</small><hr style="border:0;border-top:1px solid var(--linha)">
          Funcionários activos: <b>${lst.length}</b><br>Docentes: <b>${lst.filter(R.eDocente).length}</b><br>Mulheres: <b>${lst.filter(f => f.sexo === 'F').length}</b><br>Escolas / sectores: <b>${escolas.length}</b><br>Aposentações em 5 anos: <b>${lst.filter(f => { const d = R.diasAte(R.dataAposentacao(f)); return d != null && d <= 1825; }).length}</b>`);
        ly.on('mouseover', () => ly.setStyle({ weight: 3, fillOpacity: 0.9 })); ly.on('mouseout', () => limites.resetStyle(ly));
        if (!op.compacto && st.nivel !== 'distrito') ly.bindTooltip(`${R.esc(nome)} · ${valores[k] ?? 0}${ind[3] || ''}`, { permanent: true, direction: 'center', className: 'rot-mapa' });
      }
    }).addTo(mapa);
  }
  if (g.distrito && st.nivel !== 'distrito') L.geoJSON(g.distrito, { style: { color: R.cssVar('--hero1'), weight: 3, fill: false } }).addTo(mapa);
  // escolas
  const comCoord = R.dados.unidades.filter(u => u.lat !== '' && u.lat != null && u.lon !== '' && u.lon != null);
  if (st.escolas) {
    const maxE = Math.max(1, ...comCoord.map(u => (porUn[u.id] || []).length));
    comCoord.forEach(u => {
      const n = (porUn[u.id] || []).length;
      const mk = L.circleMarker([+u.lat, +u.lon], { radius: 4 + 10 * Math.sqrt(n / maxE), color: '#fff', weight: 1.5, fillColor: /Secund/.test(u.tipo || '') ? R.CORES[3] : u.tipo === 'Serviço Distrital' ? R.CORES[1] : R.CORES[2], fillOpacity: 0.95 })
        .bindTooltip(`<b>${R.esc(u.nome)}</b><br>${n} funcionário(s)`).bindPopup(`<b>${R.esc(u.nome)}</b><br><small>${R.esc(u.tipo || '')}</small><br>${n} funcionário(s) activo(s)<br>${R.esc(u.postoAdministrativo || '')}${u.localidade ? ' · ' + R.esc(u.localidade) : ''}<br><a href="#/unidade/${u.id}">Ver pessoal da escola ›</a>`).addTo(mapa);
      if (R.estado.mapaFoco === u.id) setTimeout(() => { if (!el.isConnected || R.mapaActivo !== mapa) return; mapa.setView([+u.lat, +u.lon], 12, { animate: false }); mk.openPopup(); R.estado.mapaFoco = null; }, 300);
    });
  }
  const leg = L.control({ position: 'bottomright' });
  leg.onAdd = () => { const d = L.DomUtil.create('div', 'legenda-mapa'); const passos = [0, .25, .5, .75, 1].map(t => Math.round(t * max)); const reais = Object.values(valores).filter(v => v > 0); d.innerHTML = `<b>${ind[1]}</b><br>${reais.length ? [...new Set(passos)].map(v => `<i style="background:${corHex(v)}"></i>${v}${ind[3] || ''}`).join('<br>') : '<small>Sem dados por área:<br>indique o posto ou as<br>coordenadas das escolas</small>'}${st.escolas && comCoord.length ? `<br><i style="background:${R.CORES[2]};border-radius:50%"></i>Escola primária<br><i style="background:${R.CORES[3]};border-radius:50%"></i>Escola secundária` : ''}`; return d; };
  leg.addTo(mapa);
  const alvo = g.distrito ? L.geoJSON(g.distrito).getBounds() : (limites ? limites.getBounds() : null);
  if (alvo && alvo.isValid()) mapa.fitBounds(alvo, { padding: [12, 12], animate: false }); else mapa.setView([-14.9, 32.2], 8, { animate: false });
  // 2.20.0: só se o mapa ainda estiver na página (mudar de página em menos de 200 ms dava «_leaflet_pos»)
  setTimeout(() => { if (el.isConnected && R.mapaActivo === mapa) try { mapa.invalidateSize(); } catch (e) { } }, 200);
  return { mapa, g, funcArea, valores, comCoord, fc };
};

R.rota('/mapa', async function (el) {
  const st = R.estado.mapa = Object.assign({ nivel: 'postos', ind: 'efectivo', fundo: 'nenhum', escolas: true }, R.estado.mapa || {});
  const cam = await R.carregarCamadas();
  const temLoc = !!cam.localidades;
  const semCoord = R.dados.unidades.filter(u => u.activa !== false && (u.lat === '' || u.lat == null));
  const semPosto = R.dados.unidades.filter(u => u.activa !== false && !u.postoAdministrativo && (u.lat === '' || u.lat == null));
  el.innerHTML = R.cabPagina('Mapa do Distrito', 'Distribuição do pessoal por distrito, posto administrativo e localidade, com base na localização das escolas. Os limites podem ser substituídos por camadas próprias (Shapefile em ZIP ou GeoJSON).',
    R.pode('editar') ? '<button class="btn" id="mp-postos">🧭 Atribuir Postos pelos Nomes</button><button class="btn prim" id="mp-local">📍 Localizar Escolas (' + semCoord.length + ')</button>' : '') +
    `<div class="cartao"><div class="barra-filtros">
      <div style="display:flex;flex-direction:column;gap:4px"><span style="font-size:12px;font-weight:600;color:var(--tinta-2)">Nível</span><div class="pill-sel" id="mp-nivel">${[['distrito', 'Distrito'], ['postos', 'Posto Administrativo'], ['localidades', 'Localidade']].map(([k, l]) => `<button class="btn peq ${st.nivel === k ? 'prim' : ''}" data-n="${k}" ${k === 'localidades' && !temLoc ? 'title="Carregue a camada de localidades"' : ''}>${l}</button>`).join(' ')}</div></div>
      <label>Indicador<select id="mp-ind">${R.INDICADORES_MAPA.map(i => `<option value="${i[0]}" ${i[0] === st.ind ? 'selected' : ''}>${i[1]}</option>`).join('')}</select></label>
      <label>Mapa de fundo<select id="mp-fundo"><option value="nenhum">Sem fundo (funciona sem Internet)</option><option value="osm">OpenStreetMap (Internet)</option><option value="satelite">Satélite (Internet)</option></select><small class="mudo" style="font-size:11px;display:block;margin-top:2px">Os fundos online usam a Internet e revelam o seu endereço IP ao serviço de mapas; «Sem fundo» funciona só com os dados guardados.</small></label>
      <label style="flex-direction:row;align-items:center;gap:6px;padding-bottom:9px"><input type="checkbox" id="mp-esc" ${st.escolas ? 'checked' : ''}> Mostrar escolas</label></div>
      ${st.nivel === 'localidades' && !temLoc ? '<div class="caixa-info aviso">Ainda não há limites de localidades. Carregue um Shapefile (ZIP) ou GeoJSON das localidades de Marávia em Configuração › Mapas.</div>' : ''}
      ${semPosto.length ? `<div class="caixa-info">${semPosto.length} escola(s) sem posto administrativo nem coordenadas não aparecem nas áreas. Use «Atribuir postos pelos nomes» ou «Localizar escolas».</div>` : ''}
      <div class="grelha" style="grid-template-columns:minmax(0,1fr) 320px"><div id="mp" class="mapa alto"></div><div id="mp-tab" style="max-height:calc(100vh - 230px);overflow:auto"></div></div>
      ${R.fonte('Limites: ' + Object.entries(cam._origem ? (typeof cam._origem === 'string' ? JSON.parse(cam._origem) : cam._origem) : {}).map(([k, v]) => k + ' – ' + v).join('; '))}</div>`;
  R.$('#mp-fundo').value = st.fundo;
  R.$$('#mp-nivel [data-n]').forEach(b => b.onclick = e => { e.preventDefault(); st.nivel = b.dataset.n; R.encaminhar(); });
  R.$('#mp-ind').onchange = e => { st.ind = e.target.value; R.encaminhar(); };
  R.$('#mp-fundo').onchange = e => { st.fundo = e.target.value; R.encaminhar(); };
  R.$('#mp-esc').onchange = e => { st.escolas = e.target.checked; R.encaminhar(); };
  const res = await R.mapaCartao(R.$('#mp'));
  if (res) {
    const ind = R.INDICADORES_MAPA.find(i => i[0] === st.ind);
    const linhas = Object.entries(res.funcArea).map(([k, lst]) => { const ft = res.fc && res.fc.features.find(f => R.chave(R.nomeArea(f)) === k); return { id: k, nome: ft ? R.nomeArea(ft) : k, n: lst.length, d: lst.filter(R.eDocente).length, m: lst.filter(f => f.sexo === 'F').length, v: res.valores[k] }; }).sort((a, b) => b.v - a.v);
    R.tabela(R.$('#mp-tab'), { linhas, exportar: true, nomeExport: 'Efectivo por ' + st.nivel, tam: 100, cols: [{ l: 'Área', k: 'nome' }, { l: ind[1], k: 'v', num: true }, { l: 'Func.', k: 'n', num: true }, { l: 'Doc.', k: 'd', num: true }], rodape: l => ['Total', '', l.reduce((s, x) => s + x.n, 0), l.reduce((s, x) => s + x.d, 0)] });
  }
  const bp = R.$('#mp-postos'); if (bp) bp.onclick = R.atribuirPostosPorNome;
  const bl = R.$('#mp-local'); if (bl) bl.onclick = R.localizarEscolas;
  // 2.14.1 (pedido 46): «Carregar Camada» passou para Configuração › Mapas; aqui ficam só os actos de uso
});

/* Atribuição automática do posto administrativo a partir do nome da escola (ex.: «ES Fíngoe» → Fíngoe). */
R.atribuirPostosPorNome = async function () {
  // 2.8 – usa os nomes dos postos e também os das 14 localidades oficiais (cada localidade pertence a um posto)
  const cam = await R.carregarCamadas(); const pj = k => cam[k] ? (typeof cam[k] === 'string' ? JSON.parse(cam[k]) : cam[k]) : null;
  const postos = ((pj('postos') || {}).features || []).map(R.nomeArea);
  const locs = ((pj('localidades') || {}).features || []).map(f => ({ nome: R.nomeArea(f), posto: (f.properties || {}).posto })).filter(l => l.posto);
  const acharPosto = n => { const pr = postos.find(p => R.chave(p) && R.chave(n).includes(R.chave(p))); if (pr) return [pr, 'nome do posto']; const l = locs.find(l => R.chave(l.nome).length > 3 && R.chave(n).includes(R.chave(l.nome))); return l ? [postos.find(p => R.chave(p) === R.chave(l.posto)) || l.posto, 'localidade ' + l.nome] : null; };
  const activas = R.dados.unidades.filter(u => u.activa !== false);
  const ja = activas.filter(u => u.postoAdministrativo);
  const prop = [], sem = [];
  activas.filter(u => !u.postoAdministrativo).forEach(u => { const r = acharPosto(u.nome) || (u.localidade ? acharPosto(u.localidade) : null); if (r) prop.push({ u: Object.assign({}, u, { postoAdministrativo: r[0] }), porque: r[1] }); else sem.push(u); });
  const r = await R.modal({ titulo: 'Atribuir Postos pelos Nomes', largura: 'largo', corpo: `<div class="grelha g3"><div class="kpi"><span class="rot">Já tinham posto</span><span class="val">${ja.length}</span></div><div class="kpi"><span class="rot">Podem ser atribuídas agora</span><span class="val">${prop.length}</span></div><div class="kpi ${sem.length ? 'alerta' : ''}"><span class="rot">Sem pista no nome</span><span class="val">${sem.length}</span></div></div>
    ${prop.length ? `<h4>A atribuir</h4><table class="simples"><tr><th>Escola</th><th>Posto</th><th>Pista</th></tr>${prop.map(x => `<tr><td>${R.esc(x.u.nome)}</td><td>${R.esc(x.u.postoAdministrativo)}</td><td class="mudo">${R.esc(x.porque)}</td></tr>`).join('')}</table>` : ''}
    ${sem.length ? `<h4>Sem pista no nome (${sem.length})</h4><p class="mudo" style="margin-top:0">O nome destas escolas não contém o nome de nenhum posto nem de nenhuma localidade. Indique a posição em «Localizar Escolas» (o posto fica atribuído pelo mapa) ou escolha o posto na ficha da escola.</p><p>${sem.map(u => R.esc(u.nome)).join(' · ')}</p>` : ''}`,
    botoes: [{ l: 'Fechar', v: null }, sem.length ? { l: 'Localizar Escolas', v: 'loc' } : null, prop.length ? { l: `Atribuir a ${prop.length}`, cls: 'prim', v: 'ok' } : null].filter(Boolean) });
  if (r === 'ok') { await R.gravar('unidades', prop.map(x => x.u)); R.aviso(prop.length + ' escola(s) com posto atribuído.', 'ok'); R.encaminhar(); }
  if (r === 'loc') R.localizarEscolas();
};

/* Localizar escolas: clique no mapa para definir as coordenadas de cada escola. */
R.localizarEscolas = async function () {
  const cam = await R.carregarCamadas();
  const lista = R.ordenarPor(R.dados.unidades.filter(u => u.activa !== false), u => ((u.lat === '' || u.lat == null) ? '0' : '1') + u.nome);
  let sel = lista[0], mk = null, mapa;
  await R.modal({
    titulo: 'Localizar Escolas no Mapa', largura: 'mlargo',
    corpo: `<div class="grelha" style="grid-template-columns:300px minmax(0,1fr)"><div><input id="lz-q" placeholder="Procurar escola…" style="margin-bottom:8px"><div id="lz-l" style="max-height:470px;overflow:auto"></div></div>
      <div><div class="caixa-info" style="margin-bottom:8px">Escolha a escola à esquerda e clique no mapa no local exacto. O posto administrativo e a localidade são atribuídos automaticamente pelos limites. Pode também escrever as coordenadas GPS.</div>
      <div class="form" style="margin-bottom:8px"><div class="campo w2"><label>Latitude</label><input id="lz-lat" type="number" step="0.000001"></div><div class="campo w2"><label>Longitude</label><input id="lz-lon" type="number" step="0.000001"></div><div class="campo w2"><label>&nbsp;</label><button class="btn prim" id="lz-g">Gravar Posição</button></div></div><div id="lz-m" class="mapa" style="height:420px"></div></div></div>`,
    aoAbrir: (m) => {
      const pj = k => cam[k] ? (typeof cam[k] === 'string' ? JSON.parse(cam[k]) : cam[k]) : null;
      mapa = L.map(m.querySelector('#lz-m'), { zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView([-15.05, 31.95], 8);
      L.tileLayer((window.SGRH_MOSAICOS || {}).osm || '/mosaicos/osm/{z}/{x}/{y}', { maxZoom: 18, attribution: '© colaboradores do OpenStreetMap' }).addTo(mapa);
      const d = pj('distrito'); const pts = pj('postos'), loc = pj('localidades');
      if (pts) L.geoJSON(pts, { style: { color: '#0d4a36', weight: 1.5, fillOpacity: 0.05 }, onEachFeature: (ft, ly) => ly.bindTooltip(R.nomeArea(ft)) }).addTo(mapa);
      if (d) mapa.fitBounds(L.geoJSON(d).getBounds(), { animate: false }); else mapa.setView([-14.9, 32.2], 8, { animate: false });
      const desenharLista = () => { const q = R.semAcento(m.querySelector('#lz-q').value); m.querySelector('#lz-l').innerHTML = lista.filter(u => !q || R.semAcento(u.nome).includes(q)).map(u => `<a class="alerta-item" data-u="${u.id}" style="margin-bottom:4px;${sel && sel.id === u.id ? 'border-color:var(--p2)' : ''}">${R.ic(u.lat ? 'map-pin' : 'circle-help')}<span>${R.esc(u.nome)}<br><small>${u.lat ? R.num(+u.lat, 4) + ', ' + R.num(+u.lon, 4) : 'sem localização'}${u.postoAdministrativo ? ' · ' + R.esc(u.postoAdministrativo) : ''}</small></span></a>`).join(''); m.querySelectorAll('[data-u]').forEach(a => a.onclick = () => escolher(R.porId('unidades', a.dataset.u))); };
      const escolher = u => { sel = u; m.querySelector('#lz-lat').value = u.lat || ''; m.querySelector('#lz-lon').value = u.lon || ''; if (mk) mk.remove(); if (u.lat) { mk = L.marker([+u.lat, +u.lon]).addTo(mapa); mapa.setView([+u.lat, +u.lon], 12); } desenharLista(); };
      m.querySelector('#lz-q').oninput = desenharLista;
      L.Icon.Default.imagePath = 'vendor/images/';
      mapa.on('click', e => { m.querySelector('#lz-lat').value = e.latlng.lat.toFixed(6); m.querySelector('#lz-lon').value = e.latlng.lng.toFixed(6); if (mk) mk.remove(); mk = L.marker(e.latlng).addTo(mapa); });
      m.querySelector('#lz-g').onclick = async () => {
        if (!sel) return; const lat = +m.querySelector('#lz-lat').value, lon = +m.querySelector('#lz-lon').value;
        if (!lat || !lon) return R.aviso('Indique a posição.', 'erro');
        const u = Object.assign({}, sel, { lat, lon });
        const pa = pts && pts.features.find(ft => R.pontoEmArea(lon, lat, ft.geometry)); if (pa) u.postoAdministrativo = R.nomeArea(pa);
        const lo = loc && loc.features.find(ft => R.pontoEmArea(lon, lat, ft.geometry)); if (lo) u.localidade = R.nomeArea(lo);
        await R.gravar('unidades', u, true); const i = lista.findIndex(x => x.id === u.id); lista[i] = R.porId('unidades', u.id); sel = lista[i];
        R.aviso(`${u.nome}: posição gravada${pa ? ' · posto ' + u.postoAdministrativo : ''}.`, 'ok'); desenharLista();
      };
      desenharLista(); if (sel) escolher(sel);
      setTimeout(() => { if (m.isConnected) try { mapa.invalidateSize(); } catch (e) { } }, 250);
    }
  });
  if (mapa) mapa.remove();
  document.querySelectorAll('.leaflet-container').forEach(x => { if (!x.isConnected || x.closest('#modais')) x.remove(); });
  document.body.style.overflow = ''; R.encaminhar();
};

/* ponto interior aproximado (média dos vértices do anel exterior maior) */
R.centroArea = function (geom) {
  const aneis = geom.type === 'Polygon' ? [geom.coordinates[0]] : geom.type === 'MultiPolygon' ? geom.coordinates.map(p => p[0]) : [];
  const a = aneis.sort((x, y) => y.length - x.length)[0]; if (!a || !a.length) return null;
  let x = 0, y = 0; a.forEach(p => { x += p[0]; y += p[1]; }); return [x / a.length, y / a.length];
};
R.soDoDistrito = function (gj, distrito) {
  const dg = (distrito.features || []).map(f => f.geometry).filter(Boolean); if (!dg.length) return gj;
  const feats = (gj.features || []).filter(f => { if (!f.geometry) return false; const c = R.centroArea(f.geometry); return !c || dg.some(g => R.pontoEmArea(c[0], c[1], g)); });
  return Object.assign({}, gj, { features: feats });
};
/* Carregar camadas próprias: Shapefile (ZIP com .shp, .dbf, .prj) ou GeoJSON. */
/* Recorta a camada ao distrito (caixa envolvente com margem), arredonda as coordenadas (≈1 m) e guarda só o nome:
   um ficheiro nacional de localidades com dezenas de MB fica com poucas centenas de KB. */
R.prepararCamada = async function (gj) {
  let caixa = null;
  try { const c = await R.carregarCamadas(); const d = c.distrito ? (typeof c.distrito === 'string' ? JSON.parse(c.distrito) : c.distrito) : null; if (d) { caixa = [180, 90, -180, -90]; const ac = co => { if (typeof co[0] === 'number') { caixa[0] = Math.min(caixa[0], co[0]); caixa[1] = Math.min(caixa[1], co[1]); caixa[2] = Math.max(caixa[2], co[0]); caixa[3] = Math.max(caixa[3], co[1]); } else co.forEach(ac); }; d.features.forEach(f => f.geometry && ac(f.geometry.coordinates)); caixa = [caixa[0] - 0.05, caixa[1] - 0.05, caixa[2] + 0.05, caixa[3] + 0.05]; } } catch (e) { }
  const bb = co => { const b = [180, 90, -180, -90]; const ac = c => { if (typeof c[0] === 'number') { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]); } else c.forEach(ac); }; ac(co); return b; };
  const arred = c => { if (typeof c[0] === 'number') return [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5]; const l = c.map(arred); return typeof l[0][0] === 'number' ? l.filter((p, i) => i === 0 || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]) : l; };
  // 2.7 – camadas oficiais com o código do distrito (adm2_pcode MZ0509 = Marávia): fica só o distrito, com o nome certo
  if ((gj.features || []).some(f => (f.properties || {}).adm2_pcode)) gj = Object.assign({}, gj, { features: gj.features.filter(f => (f.properties || {}).adm2_pcode === 'MZ0509').map(f => Object.assign({}, f, { properties: { nome: f.properties.adm4_name || f.properties.adm3_name || f.properties.adm2_name } })) });
  const feats = gj.features.filter(f => f.geometry && f.geometry.coordinates && (!caixa || (b => b[2] >= caixa[0] && b[0] <= caixa[2] && b[3] >= caixa[1] && b[1] <= caixa[3])(bb(f.geometry.coordinates))))
    .map(f => ({ type: 'Feature', properties: { nome: (f.properties || {}).nome || '' }, geometry: { type: f.geometry.type, coordinates: arred(f.geometry.coordinates) } }));
  let fc = { type: 'FeatureCollection', features: feats };
  try { const c = await R.carregarCamadas(); const d = c.distrito ? (typeof c.distrito === 'string' ? JSON.parse(c.distrito) : c.distrito) : null; if (d) fc = R.soDoDistrito(fc, d); } catch (e) { }
  return fc;
};
R.carregarCamadaMapa = async function () {
  let gj = null;
  const r = await R.modal({
    titulo: 'Carregar camada de limites', largura: 'largo',
    corpo: `<div class="form"><div class="campo w3"><label>Nível da camada</label><select id="cm-n"><option value="localidades">Localidades</option><option value="postos">Postos administrativos</option><option value="distrito">Distrito</option><option value="escolas">Pontos das escolas (associar coordenadas)</option></select></div>
     <div class="campo w3"><label>Ficheiro (.zip com Shapefile, .geojson ou .json)</label><input type="file" id="cm-f" accept=".zip,.geojson,.json"></div></div>
     <div id="cm-info" style="margin-top:12px"></div><p class="mudo">Use o sistema de coordenadas WGS 84 (EPSG:4326) ou inclua o ficheiro .prj no ZIP para conversão automática. A camada fica guardada na pasta de dados e entra nas cópias de segurança.</p>`,
    aoAbrir: m => {
      m.querySelector('#cm-f').onchange = async e => {
        const f = e.target.files[0]; if (!f) return; const info = m.querySelector('#cm-info');
        try {
          if (/\.zip$/i.test(f.name)) { let x = await shp(await f.arrayBuffer()); if (Array.isArray(x)) x = { type: 'FeatureCollection', features: x.flatMap(c => c.features) }; gj = x; }
          else gj = JSON.parse(await f.text());
          if (gj.type !== 'FeatureCollection') throw new Error('O ficheiro não é uma FeatureCollection.');
          const props = R.uniq(gj.features.flatMap(ft => Object.keys(ft.properties || {})));
          const sug = props.find(p => /^(nome|name|localidade|adm4_pt|adm3_pt|shapename|escola)$/i.test(p)) || props[0];
          info.innerHTML = `<div class="caixa-info ok">${gj.features.length} elemento(s) lidos. Escolha o campo com o nome:</div><select id="cm-p">${props.map(p => `<option ${p === sug ? 'selected' : ''}>${R.esc(p)}</option>`).join('')}</select><div class="mudo" id="cm-ex" style="margin-top:6px"></div>`;
          const ex = () => { const p = m.querySelector('#cm-p').value; m.querySelector('#cm-ex').textContent = 'Exemplos: ' + gj.features.slice(0, 6).map(ft => (ft.properties || {})[p]).join(', '); };
          m.querySelector('#cm-p').onchange = ex; ex();
        } catch (err) { gj = null; info.innerHTML = `<div class="caixa-info perigo">Não foi possível ler o ficheiro: ${R.esc(err.message)}</div>`; }
      };
    },
    botoes: [{ l: 'Repor Camada Original', acc: async m => { const n = m.querySelector('#cm-n').value; if (!await R.confirmar('Remover a camada carregada de «' + n + '»?')) return false; await R.api('/api/mapas/' + n, { method: 'DELETE' }); R._camadas = null; } }, { l: 'Cancelar', v: null },
    {
      l: 'Carregar', cls: 'prim', acc: async m => {
        if (!gj) { R.aviso('Escolha um ficheiro válido.', 'erro'); return false; }
        const n = m.querySelector('#cm-n').value, p = m.querySelector('#cm-p').value;
        gj.features.forEach(ft => { ft.properties = ft.properties || {}; ft.properties.nome = String(ft.properties[p] ?? '').trim(); });
        if (n === 'escolas') {
          const pts = gj.features.filter(ft => ft.geometry && ft.geometry.type === 'Point');
          const assoc = []; for (const ft of pts) { const u = R.dados.unidades.find(u => R.chave(u.nome) === R.chave(ft.properties.nome) || R.chave(u.nome).endsWith(R.chave(ft.properties.nome))); if (u) assoc.push(Object.assign({}, u, { lon: ft.geometry.coordinates[0], lat: ft.geometry.coordinates[1] })); }
          if (!assoc.length) { R.aviso('Nenhum ponto corresponde a nomes de escolas registadas.', 'erro'); return false; }
          if (!await R.confirmar(`Associar coordenadas a ${assoc.length} de ${pts.length} escola(s)?`)) return false;
          await R.gravar('unidades', assoc);
        } else {
          const leve = await R.prepararCamada(gj);
          if (!leve.features.length) { R.aviso('Nenhum elemento do ficheiro fica dentro do distrito de Marávia. Confirme o sistema de coordenadas (WGS 84) ou inclua o .prj no ZIP.', 'erro'); return false; }
          const tam = JSON.stringify(leve).length; if (tam > 28e6) { R.aviso(`A camada continua muito grande (${R.num(tam / 1e6, 1)} MB) mesmo depois de recortada ao distrito. Simplifique-a no QGIS (Vector › Geometria › Simplificar) e volte a carregar.`, 'erro'); return false; }
          await R.api('/api/mapas/' + n, { method: 'POST', corpo: leve });
          if (leve.features.length < gj.features.length) R.aviso(`Guardados ${leve.features.length} de ${gj.features.length} elementos (só os do distrito de Marávia).`, 'ok');
          R.aviso('Camada carregada.', 'ok');
        }
        R._camadas = null;
      }
    }]
  });
  if (r) R.encaminhar();
};

/* SGRH-Marávia – Movimentos e actos administrativos */
'use strict';

R.rota('/movimentos', function (el) {
  const st = R.estado.filtroMov = R.estado.filtroMov || { tipo: '', estado: '', ano: '', q: '' };
  el.innerHTML = R.cabPagina('Movimentos e Actos Administrativos', 'Nomeações, progressões, promoções, mudanças de carreira, transferências, comissões de serviço, aposentações e outros actos – com tramitação até ao visto do Tribunal Administrativo.',
    R.pode('editar') ? '<button class="btn prim" id="n-mov">＋ Registar Acto</button>' : '') +
    `<div class="grelha g4" id="kpi-mov"></div><div class="cartao" style="margin-top:16px"><div class="barra-filtros">
     <label style="flex:1">Pesquisa<input id="m-q" type="search" value="${R.esc(st.q)}" placeholder="Nome, despacho…"></label>
     <label>Tipo de acto<select id="m-tipo"><option value="">Todos</option>${R.TIPOS_MOV.map(t => `<option>${t.t}</option>`).join('')}</select></label>
     <label>Estado<select id="m-estado"><option value="">Todos</option><option value="pend">Pendentes (não concluídos)</option>${R.ESTADOS_MOV.map(t => `<option>${t}</option>`).join('')}</select></label>
     <label>Ano<select id="m-ano"><option value="">Todos</option>${R.uniq(R.dados.movimentos.map(m => (m.data || '').slice(0, 4))).reverse().map(a => `<option>${a}</option>`).join('')}</select></label></div><div id="t-mov"></div></div>`;
  R.$('#m-tipo').value = st.tipo; R.$('#m-estado').value = st.estado; R.$('#m-ano').value = st.ano;
  const filtrar = () => R.dados.movimentos.filter(m => {
    if (st.tipo && m.tipo !== st.tipo) return false;
    if (st.estado === 'pend' ? ['Concluído', 'Visado', 'Anulado', 'Indeferido'].includes(m.estado) : (st.estado && m.estado !== st.estado)) return false;
    if (st.ano && !(m.data || '').startsWith(st.ano)) return false;
    if (st.q) { const f = R.porId('funcionarios', m.funcionarioId); if (!R.semAcento([f && f.nome, m.despacho, m.descricao].join(' ')).includes(R.semAcento(st.q))) return false; }
    return true;
  });
  const ano = String(new Date().getFullYear());
  const doAno = R.dados.movimentos.filter(m => (m.data || '').startsWith(ano));
  R.$('#kpi-mov').innerHTML = [['Actos em ' + ano, doAno.length], ['Pendentes', R.dados.movimentos.filter(m => !['Concluído', 'Visado', 'Anulado', 'Indeferido'].includes(m.estado)).length], ['No Tribunal Administrativo', R.dados.movimentos.filter(m => m.estado === 'Submetido ao Tribunal Administrativo').length], ['Impacto mensal estimado (pendentes)', R.mt(R.dados.movimentos.filter(m => !['Concluído', 'Visado', 'Anulado', 'Indeferido'].includes(m.estado)).reduce((s, m) => s + (+m.impactoMensal || 0), 0))]].map(([l, v]) => `<div class="kpi"><span class="rot">${l}</span><span class="val" style="font-size:22px">${v}</span></div>`).join('');
  const tab = R.tabela(R.$('#t-mov'), {
    linhas: filtrar(), nomeExport: 'Movimentos e actos', ord: 0, dir: -1,
    cols: [{ l: 'Data', v: m => m.data || '', f: m => R.fd(m.data) }, { l: 'Funcionário', v: m => (R.porId('funcionarios', m.funcionarioId) || {}).nome || '', f: m => `<b>${R.esc((R.porId('funcionarios', m.funcionarioId) || {}).nome || '?')}</b>` }, { l: 'Acto', k: 'tipo' }, { l: 'Despacho / n.º', k: 'despacho' }, { l: 'Efeitos', v: m => m.dataEfeito, f: m => R.fd(m.dataEfeito) }, { l: 'Visto TA', v: m => m.vistoTA, f: m => R.fd(m.vistoTA) }, { l: 'Descrição', k: 'descricao' }, { l: 'Estado', k: 'estado', f: m => `<span class="etiqueta ${m.estado === 'Concluído' || m.estado === 'Visado' ? 'verde' : m.estado === 'Anulado' || m.estado === 'Indeferido' ? 'verm' : 'lar'}">${R.esc(m.estado || '')}</span>` }],
    aoClicar: id => R.editarMovimento(R.porId('movimentos', id))
  });
  const lig = (id, k, ev = 'onchange') => R.$('#' + id)[ev] = e => { st[k] = e.target.value; tab.actualizar(filtrar()); };
  lig('m-q', 'q', 'oninput'); lig('m-tipo', 'tipo'); lig('m-estado', 'estado'); lig('m-ano', 'ano');
  const n = R.$('#n-mov'); if (n) n.onclick = () => R.editarMovimento({});
});

R.editarMovimento = async function (mov) {
  mov = Object.assign({ estado: 'Proposto', data: R.hoje() }, mov);
  const novo = !mov.id;
  const grupos = R.uniq(R.TIPOS_MOV.map(t => t.g));
  const camposBase = [
    { k: 'funcionarioId', l: 'Funcionário', t: 'func', req: true, w: 4 },
    { k: 'tipo', l: 'Tipo de acto', t: 'select', op: () => R.TIPOS_MOV.map(t => [t.t, t.g + ' – ' + t.t]), req: true, w: 2 },
    { k: 'data', l: 'Data do acto / proposta', t: 'date', req: true, w: 2 }, { k: 'dataEfeito', l: 'Produz efeitos a partir de', t: 'date', w: 2 }, { k: 'estado', l: 'Estado da tramitação', t: 'select', op: R.ESTADOS_MOV, w: 2 },
    { k: 'despacho', l: 'N.º do despacho / informação-proposta', w: 2 }, { k: 'entidade', l: 'Entidade que autoriza', t: 'datalist', op: ['Administrador Distrital', 'Secretário Permanente Distrital', 'Director do Serviço Distrital', 'Director Provincial de Educação', 'Secretário de Estado na Província'], w: 2 }, { k: 'vistoTA', l: 'Data do visto / anotação do TA', t: 'date', w: 2 },
    { k: 'boletim', l: 'Publicação (BR / ordem de serviço)', w: 2 }, { k: 'ate', l: 'Válido até (substituição, acumulação, destacamento)', t: 'date', w: 2 }, { k: 'impactoMensal', l: 'Impacto orçamental mensal (MT)', t: 'number', w: 2 },
    { k: 'descricao', l: 'Descrição / fundamentação', t: 'textarea', w: 6 },
  ];
  const r = await R.modal({
    titulo: novo ? 'Registar movimento / acto administrativo' : 'Movimento – ' + mov.tipo, largura: 'largo',
    corpo: `${R.form(camposBase, mov)}<fieldset style="margin-top:14px"><legend>Alterações a aplicar na ficha</legend><div id="mv-para"></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="mv-aplicar" ${mov.aplicado ? 'disabled' : 'checked'}> ${mov.aplicado ? 'Alterações já aplicadas à ficha em ' + R.fdh(mov.aplicado) : 'Actualizar a ficha do funcionário ao gravar'}</label>
      <p class="mudo" style="margin:6px 0 0">Promoções e progressões produzem efeitos a partir da anotação do Tribunal Administrativo (Decreto n.º 36/2025, arts. 10 e 11).</p></fieldset>`,
    aoAbrir: (m) => {
      R.ligarEscolhaFunc(m);
      const desenharPara = () => {
        const tipo = m.querySelector('[data-k=tipo]').value; const def = R.TIPOS_MOV.find(t => t.t === tipo) || {};
        const f = R.porId('funcionarios', m.querySelector('input[type=hidden][data-k=funcionarioId]').value) || {};
        const para = mov.para || {};
        const campos = [];
        const sug = {};
        if (tipo === 'Progressão' && f.escalaoTSU && f.escalaoTSU !== R.ESC_ULTIMO) sug.escalaoTSU = R.ESCALOES[R.ESCALOES.indexOf(f.escalaoTSU) + 1];
        if (tipo === 'Promoção' && f.nivelTSU) { sug.nivelTSU = +f.nivelTSU + 1; sug.escalaoTSU = 'A'; }
        for (const k of (def.campos || [])) {
          if (k === 'escalaoTSU') campos.push({ k: 'p_escalaoTSU', l: 'Novo escalão', t: 'select', op: R.ESCALOES, w: 2 });
          if (k === 'nivelTSU') campos.push({ k: 'p_nivelTSU', l: 'Novo nível salarial', t: 'number', min: 1, max: 21, w: 2 });
          if (k === 'carreira') campos.push({ k: 'p_carreira', l: 'Nova carreira', t: 'select', op: () => R.CARREIRAS.map(c => c.n), w: 4 });
          if (k === 'unidadeId') campos.push({ k: 'p_unidadeId', l: 'Novo local de trabalho', t: 'unidade', w: 4 });
          if (k === 'funcao') campos.push({ k: 'p_funcao', l: 'Nova função', t: 'datalist', op: R.FUNCOES, w: 2 });
        }
        const doc = {}; for (const c of campos) { const k = c.k.slice(2); doc[c.k] = para[k] != null ? para[k] : (sug[k] != null ? sug[k] : ''); }
        const ef = def.efeito ? Object.entries(def.efeito).map(([k, v]) => `<span class="etiqueta azul">${k === 'situacao' ? 'Situação' : k === 'tipoProvimento' ? 'Provimento' : 'Relação com o quadro'} → ${R.esc(v)}</span>`).join(' ') : '';
        m.querySelector('#mv-para').innerHTML = (f.id ? `<p class="mudo" style="margin-top:0">Situação actual: ${R.esc(f.carreira || '')} ${R.nivelEsc(f) ? '· nível ' + R.nivelEsc(f) : ''} · ${R.esc(R.local(f))} · ${R.esc(f.funcao || '')} · ${R.esc(f.situacao || 'Activo')}</p>` : '') + (campos.length ? R.form(campos, doc) : '') + (ef ? `<div style="margin-top:8px">${ef}</div>` : '') + (!campos.length && !ef ? '<p class="mudo">Este acto não altera automaticamente campos da ficha.</p>' : '');
      };
      m.querySelector('[data-k=tipo]').addEventListener('change', desenharPara);
      m.addEventListener('func-escolhido', desenharPara);
      desenharPara();
    },
    botoes: [!novo && R.pode('editar') ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (await R.confirmar('Eliminar este registo de movimento? (a ficha do funcionário não é revertida)')) { await R.eliminar('movimentos', mov.id); return 'x'; } return false; } } : null,
    { l: 'Fechar', v: null }, R.pode('editar') ? {
      l: 'Gravar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m)) return false;
        const d = R.lerForm(m.querySelector('.form'), mov);
        const para = {};
        m.querySelectorAll('#mv-para [data-k]').forEach(i => { if (i.value !== '') para[i.dataset.k.slice(2)] = i.type === 'number' ? +i.value : i.value; });
        d.para = para;
        const f = R.porId('funcionarios', d.funcionarioId);
        d.funcionarioNome = f ? f.nome : '';
        const aplicar = m.querySelector('#mv-aplicar').checked && !mov.aplicado;
        if (aplicar && f) {
          const def = R.TIPOS_MOV.find(t => t.t === d.tipo) || {};
          const novoF = Object.assign({}, f, def.efeito || {}, para);
          const ref = d.dataEfeito || d.vistoTA || d.data;
          if ('escalaoTSU' in para) novoF.dataEscalao = ref;
          if ('nivelTSU' in para) novoF.dataNivel = ref;
          if ('carreira' in para) { novoF.dataCarreira = ref; const c = R.carreira(para.carreira); if (c) novoF.regime = c.r; }
          if ('unidadeId' in para && para.unidadeId !== f.unidadeId) {
            // 2.6 – percurso de colocações: o local anterior fica no histórico da ficha
            const h = (f.historicoLocais || []).slice(); const ant = R.porId('unidades', f.unidadeId);
            if (f.unidadeId) h.push({ unidadeId: f.unidadeId, nome: ant ? ant.nome : '', de: f.dataColocacao || '', ate: ref, acto: d.tipo, despacho: d.despacho || '' });
            novoF.historicoLocais = h; novoF.dataColocacao = ref;
          }
          if (d.tipo === 'Nomeação definitiva' || d.tipo === 'Nomeação provisória') { novoF.dataNomeacao = ref; if (d.vistoTA) novoF.vta = d.vistoTA; if (d.tipo === 'Nomeação definitiva' && !f.dataNomeacaoDefinitiva) novoF.dataNomeacaoDefinitiva = ref; if (d.tipo === 'Nomeação provisória' && !f.dataNomeacaoProvisoria) { novoF.dataNomeacaoProvisoria = ref; if (d.vistoTA) novoF.vtaProvisoria = d.vistoTA; } }
          const mud = Object.keys(novoF).filter(k => String(novoF[k] ?? '') !== String(f[k] ?? ''));
          d.resumoAlteracao = mud.map(k => `${k}: ${f[k] ?? '–'} → ${novoF[k]}`).join('; ');
          await R.gravar('funcionarios', novoF, true);
          d.aplicado = new Date().toISOString().slice(0, 19);
        }
        await R.gravar('movimentos', d);
        return d;
      }
    } : null].filter(Boolean)
  });
  if (r && r.id && r.funcionarioId && /Transfer|Coloca|Afecta|Destaca|Nomea/i.test(r.tipo || '')) {
    const mod = /Transfer|Destaca/i.test(r.tipo) ? 'guia' : /Nomea/i.test(r.tipo) ? '' : 'nota';
    const ok = await R.confirmar(`Movimento gravado${r.aplicado ? ' e ficha actualizada' : ''}. Quer emitir já o documento (${R.esc(r.tipo)})?`, 'Documento do acto', 'prim', 'Emitir o documento');
    if (ok) return R.irPara('#/documentos?f=' + r.funcionarioId + (mod && R.MODELOS && R.MODELOS.some(x => x.id === mod) ? '&modelo=' + mod : ''));
  }
  if (r) R.encaminhar();
};

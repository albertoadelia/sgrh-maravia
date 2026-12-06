/* SGRH-Marávia – Biblioteca (legislação, modelos POEMA) e Glossário / Ajuda */
'use strict';

R.rota('/biblioteca', async function (el) {
  el.innerHTML = '<div class="vazio">A carregar a biblioteca…</div>';
  const cat = await R.api('/api/biblioteca');
  const st = R.estado.bib = R.estado.bib || { q: '', estado: '', cat: '' };
  const cls = e => /Em vigor/.test(e) ? 'verde' : /Revogado/.test(e) ? 'verm' : /Parcial|Verificar/.test(e) ? 'lar' : /Modelo|Guia/.test(e) ? 'azul' : 'cinza';
  const ic = f => /\.pdf$/i.test(f) ? '📕' : /\.xls/i.test(f) ? '📗' : /\.doc/i.test(f) ? '📘' : '📄';
  el.innerHTML = R.cabPagina('Biblioteca', 'Legislação de Recursos Humanos, modelos e manuais. Inclui o acervo do módulo POEMA de auto-aprendizagem – alguns documentos estão desactualizados e ficam como referência histórica, com o estado indicado.',
    R.pode('editar') ? '<button class="btn prim" id="b-add">＋ Adicionar Documento</button>' : '') +
    `<a class="cartao" href="#/carreiras-historia" style="display:flex;gap:14px;align-items:center;margin-bottom:14px;text-decoration:none;color:inherit"><span class="ic-kpi">${R.ic('landmark')}</span><span><b>Carreiras: Antes e Agora</b><br><span class="mudo">Como eram as carreiras (classes e escalões), como são hoje (níveis e escalões da TSU) e a equivalência, com os enquadramentos definitivos de 2023 do distrito.</span></span></a><div class="caixa-info"><b>Quadro legal actual usado pelo sistema:</b> EGFAE – Lei n.º 4/2022, de 11 de Fevereiro, alterada pela Lei n.º 10/2026, de 29 de Junho (aposentação aos 65 anos); REGFAE – Decreto n.º 28/2022, alterado pelo Decreto n.º 32/2023; TSU – Lei n.º 5/2022; SCR – Decreto n.º 36/2025, de 28 de Outubro; SAD – Decreto n.º 69/2026, de 6 de Novembro; SNE – Lei n.º 18/2018.</div>
    <div class="cartao"><div class="barra-filtros"><label style="flex:1">Pesquisa<input id="b-q" type="search" value="${R.esc(st.q)}"></label><label>Estado<select id="b-est"><option value="">Todos</option>${R.uniq(cat.map(d => d.estado)).map(e => `<option>${R.esc(e)}</option>`).join('')}</select></label><label>Categoria<select id="b-cat"><option value="">Todas</option>${R.uniq(cat.map(d => d.categoria)).map(e => `<option>${R.esc(e)}</option>`).join('')}</select></label></div><div id="b-lista"></div></div>`;
  R.$('#b-est').value = st.estado; R.$('#b-cat').value = st.cat;
  const mostrar = () => {
    const q = R.semAcento(st.q);
    const l = cat.filter(d => (!q || R.semAcento([d.titulo, d.nota, d.ficheiro, d.categoria].join(' ')).includes(q)) && (!st.estado || d.estado === st.estado) && (!st.cat || d.categoria === st.cat));
    const grupos = R.uniq(l.map(d => d.categoria));
    R.$('#b-lista').innerHTML = grupos.map(g => `<h4 style="margin-top:14px">${R.esc(g)}</h4>${l.filter(d => d.categoria === g).map(d => `<div class="biblio-item"><span class="ic">${d.referencia ? '📜' : ic(d.ficheiro)}</span><div class="t"><b>${d.existe ? `<a href="#" data-bver="${R.esc(d.ficheiro)}">${R.esc(d.titulo)}</a>` : R.esc(d.titulo)}</b><small class="resumo-doc">${R.esc(d.nota || '')}</small><small class="mudo">${d.existe ? '' : d.referencia ? ' · referência (texto no Boletim da República)' : ' · ficheiro não encontrado na pasta Biblioteca'}</small></div><span class="etiqueta ${cls(d.estado)}">${R.esc(d.estado)}</span>${d.substituido ? '<span class="etiqueta azul" title="Ficheiro actualizado">actualizado</span>' : ''}${R.pode('editar') ? `<button class="btn peq" data-bact="${R.esc(d.original || d.ficheiro)}" title="${d.existe ? 'Substituir o ficheiro ou corrigir os dados' : 'Anexar o ficheiro ou corrigir os dados'}">${R.ic(d.existe ? 'file-up' : 'paperclip', 'p')} ${d.existe ? 'Actualizar' : 'Anexar Ficheiro'}</button>` : ''}${d.existe && R.pode('admin') ? `<button class="btn peq perigo" data-bdel="${R.esc(d.ficheiro)}" title="Apagar da Biblioteca (só o Administrador)">${R.ic('trash-2', 'p')}</button>` : ''}</div>`).join('')}`).join('') || '<div class="vazio">Nenhum documento.</div>';
    const urlB = f => '/biblioteca/' + f.split('/').map(encodeURIComponent).join('/');
    R.$('#b-lista').querySelectorAll('[data-bver]').forEach(a => a.onclick = ev => { ev.preventDefault(); const d = cat.find(x => x.ficheiro === a.dataset.bver); R.verFicheiro(urlB(a.dataset.bver), (d && d.titulo ? d.titulo + '.' + R.extensao(a.dataset.bver) : a.dataset.bver.split('/').pop()), ''); });
    R.$('#b-lista').querySelectorAll('[data-bdel]').forEach(b => b.onclick = async () => { const d = cat.find(x => x.ficheiro === b.dataset.bdel); if (!await R.confirmar(`Apagar «${d ? d.titulo : b.dataset.bdel}» da Biblioteca? Deixa de aparecer em todos os computadores; fica uma cópia em dados\\biblioteca-apagados.`)) return; try { await R.api('/api/biblioteca?ficheiro=' + encodeURIComponent(b.dataset.bdel), { method: 'DELETE' }); R.aviso('Documento apagado da Biblioteca.', 'ok'); R.encaminhar(); } catch (e) { R.erro(e); } });
    R.$('#b-lista').querySelectorAll('[data-bact]').forEach(b => b.onclick = () => R.actualizarDocBiblioteca(cat.find(d => (d.original || d.ficheiro) === b.dataset.bact), cat));
  };
  R.$('#b-q').oninput = e => { st.q = e.target.value; mostrar(); };
  R.$('#b-est').onchange = e => { st.estado = e.target.value; mostrar(); };
  R.$('#b-cat').onchange = e => { st.cat = e.target.value; mostrar(); };
  mostrar();
  const add = R.$('#b-add');
  if (add) add.onclick = async () => {
    const r = await R.modal({
      titulo: 'Adicionar documento à biblioteca', corpo: R.form([{ k: 'titulo', l: 'Título', req: true, w: 6 }, { k: 'categoria', l: 'Categoria', t: 'datalist', op: R.uniq(cat.map(d => d.categoria)), w: 3 }, { k: 'estado', l: 'Estado', t: 'select', op: ['Em vigor', 'Parcialmente em vigor', 'Revogado', 'Histórico', 'Verificar vigência', 'Modelo', 'Guia'], w: 3 }, { k: 'nota', l: 'Nota', t: 'textarea', w: 6 }], {}) + '<input type="file" id="b-fic" style="margin-top:10px">',
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Carregar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; const fic = m.querySelector('#b-fic').files[0]; if (!fic) { R.aviso('Escolha o ficheiro.', 'erro'); return false; } const fd = new FormData(); fd.append('ficheiro', fic); const d = R.lerForm(m); Object.entries(d).forEach(([k, v]) => fd.append(k, v)); const resp = await fetch('/api/biblioteca', { method: 'POST', body: fd }); if (!resp.ok) throw new Error((await resp.json()).erro); } }]
    });
    if (r) R.encaminhar();
  };
});

R.rota('/glossario', async function (el) {
  let gl = R._glossario;
  if (!gl) { try { gl = R._glossario = await (await fetch('glossario.json')).json(); } catch (e) { gl = []; } }
  const extra = [
    { termo: 'e-SIP', definicao: 'Sistema electrónico de Informação de Pessoal do Estado: registo nacional dos funcionários e agentes do Estado, base para os actos administrativos e para o e-Folha.' },
    { termo: 'e-Folha', definicao: 'Módulo do e-SISTAFE para o processamento electrónico dos salários e pensões dos funcionários do Estado.' },
    { termo: 'TSU', definicao: 'Tabela Salarial Única (Lei n.º 5/2022): níveis salariais 1 a 21 e escalões A, B e C.' },
    { termo: 'Avaliação de potencial', definicao: 'Valoração das capacidades técnico-profissionais do funcionário para graduar a progressão dentro do mesmo escalão (Decreto n.º 36/2025, arts. 12–16 e Anexo V).' },
    { termo: 'Progressão', definicao: 'Mudança de escalão dentro do mesmo nível salarial (Decreto n.º 36/2025, art. 11).' },
    { termo: 'Promoção', definicao: 'Mudança de um nível salarial para o imediatamente superior, para o escalão mais baixo, dentro da mesma carreira (Decreto n.º 36/2025, art. 10).' },
    { termo: 'SAD', definicao: 'Subsistema de Avaliação do Desempenho (Decreto n.º 69/2026): avaliação anual, escala de 0 a 20, cinco níveis de classificação.' },
    { termo: 'Relação com o quadro', definicao: 'Situação do funcionário face ao quadro de pessoal: AQ (activo no quadro), AFQ (activo fora do quadro), InQ (inactivo no quadro), InFQ (inactivo fora do quadro) – modelo da base de dados POEMA.' },
  ];
  const todos = extra.concat(gl).sort((a, b) => a.termo.localeCompare(b.termo, 'pt'));
  el.innerHTML = R.cabPagina('Glossário e Ajuda', 'Termos de gestão de RH e finanças públicas (glossário POEMA, complementado) e guia rápido do sistema.') +
    `<div class="grelha g2"><div class="cartao"><h3>Guia Rápido</h3>
     <ol style="line-height:1.7;padding-left:18px"><li><b>Funcionários</b> – pesquise na barra superior; abra a ficha para ver carreira, assiduidade, avaliações, processo e anexos.</li>
     <li><b>Movimentos</b> – registe cada acto (promoção, transferência, aposentação…) e marque «Actualizar a ficha»: o sistema altera a ficha e guarda o histórico.</li>
     <li><b>Enquadramento TSU</b> – em Progressão e promoção › Enquadramento, atribua nível e escalão por grupos de classe antiga.</li>
     <li><b>SAD</b> – crie as fichas do ano, lance as pontuações dos dois semestres; a classificação final e os efeitos na carreira são calculados.</li>
     <li><b>Relatórios</b> – tabela-resumo, tabela dinâmica e outros; exporte para Excel ou imprima com cabeçalho.</li><li><b>Relatório da Repartição</b> – escolha a periodicidade (mensal a anual); o sistema calcula as tabelas e o texto-base, que pode editar e justificar antes de imprimir ou guardar em Word.</li><li><b>Folhas de Salários</b> – carregue os PDF do e-CAF para completar NUIT, descontos e descontos bancários.</li>
     <li><b>Documentos</b> – declarações, despachos e guias gerados da ficha, editáveis, com numeração no livro de registo.</li>
     <li><b>Cópias de segurança</b> – automáticas diariamente na pasta <kbd>dados\\copias</kbd>; faça também cópias manuais para uma pen ou para a nuvem.</li>
     <li><b>Rede</b> – para vários técnicos usarem o mesmo sistema, active «partilharNaRede» em <kbd>dados\\servidor.json</kbd> e aceda de outro computador a <kbd>https://IP-deste-computador:8651</kbd>.</li></ol>
     <h3>Atalhos</h3><p><kbd>↑</kbd> <kbd>↓</kbd> <kbd>Enter</kbd> na pesquisa global · <kbd>Esc</kbd> fecha janelas · clique num cabeçalho de tabela para ordenar.</p>
     <h3>Fontes das Regras</h3><p class="mudo">Lei n.º 4/2022 (EGFAE) e Lei n.º 10/2026; Decreto n.º 36/2025 (SCR); Decreto n.º 69/2026 (SAD); Módulo de Recursos Humanos POEMA (processo individual, base de dados, planificação de professores, impacto orçamental). Confirme sempre os casos concretos com a legislação e as orientações superiores.</p></div>
     <div class="cartao"><h3>Glossário (${todos.length} termos)</h3><input id="g-q" type="search" placeholder="Procurar termo…" style="margin-bottom:10px"><div id="g-l" style="max-height:70vh;overflow:auto"></div></div></div>`;
  const mostrar = () => { const q = R.semAcento(R.$('#g-q').value); R.$('#g-l').innerHTML = todos.filter(t => !q || R.semAcento(t.termo + ' ' + t.definicao).includes(q)).map(t => `<div style="padding:8px 0;border-bottom:1px solid #eef1f4"><b>${R.esc(t.termo)}</b><br><span>${R.esc(t.definicao)}</span></div>`).join(''); };
  R.$('#g-q').oninput = mostrar; mostrar();
});

/* 2.5 – Actualizar um documento da biblioteca: novo ficheiro (substitui o anterior, que fica guardado),
   anexar o ficheiro a uma lei que só tinha a referência, ou corrigir título, estado e nota. */
R.actualizarDocBiblioteca = async function (d, cat) {
  if (!d) return;
  const r = await R.modal({ titulo: (d.existe ? 'Actualizar' : 'Anexar ficheiro a') + ' – ' + d.titulo,
    corpo: R.form([{ k: 'titulo', l: 'Título', req: true, w: 6 }, { k: 'categoria', l: 'Categoria', t: 'datalist', op: R.uniq(cat.map(x => x.categoria)), w: 3 }, { k: 'estado', l: 'Estado', t: 'select', op: ['Em vigor', 'Parcialmente em vigor', 'Revogado', 'Histórico', 'Verificar vigência', 'Modelo', 'Guia', 'Sem classificação'], w: 3 }, { k: 'nota', l: 'Nota (ex.: alterado pela Lei n.º …)', t: 'textarea', w: 6 }], d) +
      `<div style="margin-top:10px"><label style="font-weight:600;font-size:12px">${d.existe ? 'Novo ficheiro (opcional – substitui o actual; o anterior fica guardado)' : 'Ficheiro do documento (PDF, Word…)'}</label><br><input type="file" id="ba-fic"></div>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => {
      if (!R.validarForm(m)) return false;
      const fd = new FormData(); const fic = m.querySelector('#ba-fic').files[0]; if (fic) fd.append('ficheiro', fic);
      fd.append('substitui', d.original || d.ficheiro);
      Object.entries(R.lerForm(m)).forEach(([k, v]) => fd.append(k, v));
      const resp = await fetch('/api/biblioteca', { method: 'POST', body: fd }); if (!resp.ok) throw new Error((await resp.json()).erro);
      R.aviso(fic ? 'Ficheiro actualizado.' : 'Dados do documento actualizados.', 'ok');
    } }] });
  if (r) R.encaminhar();
};

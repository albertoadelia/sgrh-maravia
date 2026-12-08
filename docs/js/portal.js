/* SGRH-Marávia 2.15.2 – Portal do Funcionário (página pública, só leitura); 2.17.0 – data dd/mm/aaaa;
   2.20.0 – estado do processo, os meus documentos, salário do mês, férias; Voltar e Iniciar sessão no fundo */
'use strict';
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fd = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : esc(d); };
  const csrf = () => { const n = 'sgrh_csrf' + (location.port ? '_' + location.port : ''); const m = document.cookie.split('; ').find(x => x.startsWith(n + '=')); return m ? decodeURIComponent(m.split('=')[1]) : ''; };
  const api = async (url, corpo) => {
    const op = { credentials: 'same-origin', headers: {} };
    if (corpo) { op.method = 'POST'; op.headers['Content-Type'] = 'application/json'; const c = csrf(); if (c) op.headers['X-SGRH-CSRF'] = c; op.body = JSON.stringify(corpo); }
    const r = await fetch(url, op); let o = {}; try { o = await r.json(); } catch (e) { }
    if (!r.ok) { const e = new Error(o.erro || 'Erro ' + r.status); e.status = r.status; throw e; }
    return o;
  };
  const mostrar = id => ['#p-fora', '#p-inactivo', '#p-dentro'].forEach(x => { $(x).hidden = x !== id; });
  const ROT = { nome: 'Nome', sexo: 'Sexo', dataNasc: 'Data de nascimento', bi: 'BI', biValidade: 'Validade do BI', nuit: 'NUIT', carreira: 'Carreira', classe: 'Classe (antiga)', escalao: 'Escalão (antigo)', nivelTSU: 'Nível salarial', escalaoTSU: 'Escalão', funcao: 'Função', dataIngresso: 'Ingresso no Aparelho do Estado', dataCarreira: 'Início na carreira', dataNivel: 'Data do nível', dataEscalao: 'Data do escalão', nivelAcademico: 'Nível académico', habLiterarias: 'Habilitações literárias', habProfissionais: 'Habilitações profissionais', situacao: 'Situação', tipoProvimento: 'Provimento', nProcesso: 'N.º de processo', cracha: 'Crachá', local: 'Local de trabalho' };
  const tabela = (l, cols) => l.length ? `<table class="lista"><thead><tr>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr>${cols.map(c => `<td>${/^(data|inicio|fim)/.test(c[0]) || c[0] === 'dataHomologacao' ? fd(x[c[0]]) : esc(x[c[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="vazio">Sem registos.</p>';
  const dentro = async (dados) => {
    const o = dados || await api('/api/portal/eu');
    if (o.instituicao) $('#inst').textContent = o.instituicao;
    const e = o.eu || {};
    $('#p-nome').textContent = e.nome || 'Os meus dados';
    const av = document.getElementById('p-aviso-bi'); if (av) av.remove();
    if (o.biCaducado) $('#p-nome').insertAdjacentHTML('afterend', `<div class="cartao" id="p-aviso-bi" style="border-color:#e0a100;background:#fff8e6"><b>O seu Bilhete de Identidade caducou em ${fd(o.biCaducado)}.</b> Renove-o e entregue uma cópia do BI novo na Repartição de Recursos Humanos, para manter o processo em dia.</div>`);
    $('#p-dados').innerHTML = Object.keys(ROT).filter(k => e[k] != null && e[k] !== '').map(k => `<tr><th>${ROT[k]}</th><td>${/^data|Validade$/.test(k) ? fd(e[k]) : esc(e[k])}</td></tr>`).join('');
    $('#p-aval').innerHTML = tabela(o.avaliacoes || [], [['ano', 'Ano'], ['modelo', 'Ficha'], ['final', 'Pontuação'], ['classificacao', 'Classificação'], ['dataHomologacao', 'Homologação']]);
    seccoes2200(o);
    $('#p-form-l').innerHTML = tabela(o.formacoes || [], [['inicio', 'Início'], ['titulo', 'Formação'], ['horas', 'Horas'], ['entidade', 'Entidade']]);
    $('#p-aus').innerHTML = tabela(o.ausencias || [], [['inicio', 'Início'], ['fim', 'Fim'], ['tipo', 'Tipo'], ['dias', 'Dias']]);
    $('#p-mov').innerHTML = tabela(o.movimentos || [], [['data', 'Data'], ['tipo', 'Acto'], ['resumo', 'Resumo']]);
    mostrar('#p-dentro');
  };
  /* 2.20.0: estado do processo, os meus documentos (ver e descarregar), salário do mês e férias – só consulta */
  const mt = v => { const n = +String(v == null ? '' : v).replace(',', '.'); return isNaN(n) || v === '' || v == null ? '–' : n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' MT'; };
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const mesTxt = m => { const x = /^(\d{4})-(\d{2})/.exec(String(m || '')); return x ? MESES[+x[2] - 1] + ' de ' + x[1] : esc(m || ''); };
  let previaF = '';
  const urlAnexo = (id, baixar) => '/api/portal/anexo/' + encodeURIComponent(id) + '?' + (baixar ? 'baixar=1&' : '') + (previaF ? 'previa=' + encodeURIComponent(previaF) : '');
  const seccoes2200 = o => {
    const p = o.processo || { entregues: [], emFalta: [], caducados: [], total: 0 };
    const nEnt = (p.entregues || []).length, pct = p.total ? Math.round(100 * nEnt / p.total) : 0;
    const cad = p.caducados || [], falta = p.emFalta || [];
    const sal = o.salario, fer = o.ferias || {};
    const ultAv = (o.avaliacoes || []).find(a => a.final != null && a.final !== '');
    $('#p-resumo').innerHTML = `<div class="kpi${falta.length || cad.length ? ' alerta' : ''}"><small>Processo individual</small><b>${falta.length ? falta.length + ' em falta' : 'Em dia'}</b>${cad.length ? `<small>${cad.length} documento(s) caducado(s)</small>` : ''}</div>
      <div class="kpi"><small>Salário ${sal && sal.mes ? 'de ' + mesTxt(sal.mes) : 'do mês'}</small><b>${sal ? mt(sal.liquido) : '–'}</b>${sal ? '<small>valor líquido</small>' : '<small>sem folha registada</small>'}</div>
      <div class="kpi"><small>Última avaliação</small><b>${ultAv ? esc(ultAv.classificacao || ultAv.final) : '–'}</b>${ultAv ? `<small>${esc(ultAv.ano)}</small>` : ''}</div>
      <div class="kpi"><small>Férias gozadas em ${esc(fer.ano || new Date().getFullYear())}</small><b>${esc(fer.gozados || 0)} dias</b></div>`;
    $('#p-proc').innerHTML = `<p style="margin-top:0">${nEnt} de ${p.total} documentos do processo estão registados como entregues.</p><div class="barra-proc" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Documentos entregues"><i style="width:${pct}%"></i></div>
      ${cad.length ? `<div class="cartao" style="border-color:#e0a100;background:#fff8e6;margin:8px 0"><b>Documentos caducados:</b> ${cad.map(c => esc(c.doc) + ' (validade ' + fd(c.validade) + ')').join('; ')}. Entregue uma cópia actualizada na Repartição de Recursos Humanos.</div>` : ''}
      ${falta.length ? `<p><b>Em falta</b> (documentos pessoais que todos entregam):</p><ul class="lista-docs">${falta.map(d => `<li class="falta">${esc(d)}</li>`).join('')}</ul>` : '<p>Os documentos pessoais estão todos entregues.</p>'}
      ${nEnt ? `<details style="margin-top:10px"><summary>Ver os ${nEnt} documentos entregues</summary><ul class="lista-docs">${p.entregues.map(d => `<li class="ok">${esc(d)}</li>`).join('')}</ul></details>` : ''}
      <p class="mudo" style="margin-bottom:0">Para entregar um documento, dirija-se à Repartição de Recursos Humanos.</p>`;
    const anx = o.anexos || [];
    $('#p-anx').innerHTML = !anx.length ? '<p class="vazio">Ainda não há documentos digitalizados no seu processo.</p>' : (WEB ? '<p class="mudo" style="margin-top:0">Na Internet vê a lista dos seus documentos; para os abrir, use o Portal no computador da Repartição ou peça uma cópia.</p>' : '') +
      anx.map(a => `<div class="doc-linha"><span class="doc-nome">${esc(a.descricao || a.nomeOriginal || 'Documento')}<small>${esc(a.categoria || '')}${a.criadoEm ? ' · anexado em ' + fd(a.criadoEm) : ''}</small></span>${WEB ? '' : `<button type="button" class="sec" data-ver="${esc(a.id)}" data-nome="${esc(a.nomeOriginal || a.descricao || 'Documento')}" data-mime="${esc(a.mime || '')}">Ver</button><a class="botao-ligacao sec" href="${urlAnexo(a.id, true)}" download>Descarregar</a>`}</div>`).join('');
    document.querySelectorAll('#p-anx [data-ver]').forEach(b => b.onclick = () => verDoc(b.dataset.ver, b.dataset.nome, b.dataset.mime));
    $('#p-sal').innerHTML = !sal ? '<p class="vazio">A Repartição ainda não carregou a folha de salários com o seu nome.</p>' : `<p style="margin-top:0">Folha de <b>${mesTxt(sal.mes)}</b>.</p><table class="lista salario-tab"><tbody><tr><th>Vencimento base</th><td>${mt(sal.vencimentoBase)}</td></tr><tr><th>Abonos</th><td>${mt(sal.totalAbonos)}</td></tr><tr><th>Descontos</th><td>${mt(sal.totalDescontos)}</td></tr><tr><th>Líquido</th><td><b>${mt(sal.liquido)}</b></td></tr></tbody></table><p class="mudo">Para o recibo completo, peça-o à Repartição de Recursos Humanos.</p>`;
    $('#p-fer').innerHTML = `<p style="margin-top:0">Férias gozadas: <b>${esc(fer.gozados || 0)} dias</b> em ${esc(fer.ano || '')}${fer.anoAnterior ? ` · ${esc(fer.anoAnterior)} dias em ${esc((fer.ano || 0) - 1)}` : ''}. Abaixo, todas as férias, faltas e licenças registadas (sem a informação de saúde).</p>`;
  };
  const verDoc = (id, nome, mime) => {
    const d = $('#p-ver'); $('#p-ver-t').textContent = nome; $('#p-ver-baixar').href = urlAnexo(id, true);
    const u = urlAnexo(id, false); const c = $('#p-ver-corpo');
    c.innerHTML = /^image\//.test(mime) || /\.(jpe?g|png|gif|webp)$/i.test(nome) ? `<img src="${u}" alt="${esc(nome)}">` : /pdf/.test(mime) || /\.pdf$/i.test(nome) ? `<iframe src="${u}" title="${esc(nome)}"></iframe>` : `<p style="padding:20px">Este tipo de ficheiro não se pré-visualiza aqui. Use «Descarregar».</p>`;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  };
  $('#p-ver-fechar').addEventListener('click', () => { const d = $('#p-ver'); $('#p-ver-corpo').innerHTML = ''; d.close ? d.close() : d.removeAttribute('open'); });
  // botões no fundo: Voltar (página anterior, ou a entrada) e Iniciar sessão no SGRH (utilizadores)
  $('#p-voltar').addEventListener('click', ev => { if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) { ev.preventDefault(); history.back(); } });

  /* 2.16.0 (9.3): na Internet (site publicado) – código por e-mail e pacote cifrado com o BI + data */
  const W = window.SGRH_WEB || {};
  let WEB = false, idxActual = '';
  const normBI = b => String(b || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const normData = d => { d = String(d || '').trim(); if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10); const m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(d); return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : ''; };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  const nuvem = async corpo => { const r = await fetch(W.p, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) }); return r.json(); };
  const abrir = async (pac, bi, nasc, sal, idx, iter) => {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normBI(bi) + '|' + normData(nasc)), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal + '|' + idx), iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const b = Uint8Array.from(atob(pac), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, k, b.subarray(12))));
  };
  const entrarWeb = async () => {
    const bi = $('#p-bi').value, nasc = $('#p-nasc').value;
    if (normBI(bi).length < 6 || !normData(nasc)) throw new Error('Escreva o número do BI e a data de nascimento.');
    const idx = await sha('sgrh-portal|' + normBI(bi));
    if (!$('#p-cod').value || idx !== idxActual) {
      idxActual = idx; const o = await nuvem({ accao: 'portal_codigo', idx });
      if (!o.ok) throw new Error(o.erro || 'O Portal não está disponível.');
      $('#p-cod-zona').hidden = false; $('#p-msg').textContent = o.mensagem || ''; $('#p-entrar').textContent = 'Confirmar o Código'; $('#p-cod').focus(); return;
    }
    const o = await nuvem({ accao: 'portal_obter', idx, codigo: $('#p-cod').value.trim() });
    if (!o.ok) throw new Error(o.erro || 'Código errado.');
    let d; try { d = await abrir(o.pacote, bi, nasc, o.sal, idx, o.iter); } catch (e) { throw new Error('Os dados não conferem. Confirme o número do BI e a data de nascimento.'); }
    $('#p-bi').value = ''; $('#p-cod').value = ''; await dentro(d);
  };
  const iniciar = async () => {
    // 2.19.0: pré-visualização do Administrador («Ver o Portal como o funcionário»), sem código nem BI
    const pv = new URLSearchParams(location.search).get('previa');
    if (pv) { previaF = pv; try { const o = await api('/api/portal/previa?f=' + encodeURIComponent(pv)); await dentro(o);
      $('#p-nome').insertAdjacentHTML('beforebegin', `<div class="cartao" style="border-color:#2b6cb0;background:#eef5ff"><b>Pré-visualização do Administrador.</b> É isto que o funcionário vê no Portal. ${o.temEmail ? 'A ficha tem e-mail: o código do Portal na Internet pode ser enviado.' : '<b>A ficha não tem e-mail:</b> na Internet, o código do Portal não pode ser enviado.'}</div>`); return; }
      catch (e) { $('#p-erro').textContent = e.message; } }
    let est = {}; try { est = await api('/api/portal/estado'); } catch (e) { }
    if (!est.activo && W.p) { WEB = true; $('#p-msg').textContent = 'Depois de escrever os dados, enviamos um código para o e-mail que está na sua ficha.'; $('#p-entrar').textContent = 'Pedir o Código'; return mostrar('#p-fora'); }
    if (est.instituicao) $('#inst').textContent = est.instituicao;
    if (!est.activo) return mostrar('#p-inactivo');
    try { await dentro(); } catch (e) { mostrar('#p-fora'); }
  };
  // 2.17.0: data de nascimento escrita como dd/mm/aaaa (as barras aparecem sozinhas); o pedido leva AAAA-MM-DD
  const nascIn = $('#p-nasc');
  const valida = t => { const iso = normData(t); if (!iso) return ''; const [a, m, d] = iso.split('-').map(Number); const x = new Date(Date.UTC(a, m - 1, d)); return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d && a > 1900 ? iso : ''; };
  nascIn.addEventListener('input', ev => {
    if (ev.inputType && ev.inputType.startsWith('delete')) return;
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nascIn.value.trim()); // colado no formato AAAA-MM-DD
    if (iso) { nascIn.value = iso[3] + '/' + iso[2] + '/' + iso[1]; nascIn.classList.toggle('invalida', !valida(nascIn.value)); return; }
    if (/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4}$/.test(nascIn.value.trim())) { nascIn.classList.toggle('invalida', !valida(nascIn.value)); return; } // já com separadores
    const d = nascIn.value.replace(/\D/g, '').slice(0, 8);
    nascIn.value = d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
    nascIn.classList.toggle('invalida', nascIn.value.length === 10 && !valida(nascIn.value));
  });
  $('#p-form').addEventListener('submit', async ev => {
    ev.preventDefault(); $('#p-erro').textContent = '';
    if (!valida(nascIn.value)) { nascIn.classList.add('invalida'); $('#p-erro').textContent = 'Escreva a data de nascimento como dia/mês/ano, por exemplo 21/10/1985.'; nascIn.focus(); return; }
    $('#p-entrar').disabled = true;
    try { if (WEB) { await entrarWeb(); return; } await api('/api/portal/entrar', { bi: $('#p-bi').value, nascimento: valida(nascIn.value) }); $('#p-bi').value = ''; await dentro(); }
    catch (e) { $('#p-erro').textContent = e.message; }
    finally { $('#p-entrar').disabled = false; }
  });
  $('#p-sair').addEventListener('click', async () => { if (!WEB) { try { await api('/api/portal/sair', {}); } catch (e) { } } mostrar('#p-fora'); });
  iniciar();
})();

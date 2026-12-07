/* SGRH-Marávia 2.14.3 – Conferir Dados entre Aparelhos (pedido 112)
   Compara as contagens e os identificadores entre o programa deste computador e a nuvem, mostra as
   diferenças e explica a causa provável (sincronização pendente, conflito, registo apagado, filtro
   de acesso ou erro de leitura). Nas colecções reservadas (Remunerações, Previdência Social) só
   aparecem contagens – nunca nomes nem valores (regra do pedido). Autor: Alberto Adélia Manhice */
'use strict';
R.rota('/conferir', function (el) {
  el.innerHTML = R.cabPagina('Conferir Dados entre Aparelhos', 'Onde está a diferença entre o que este computador tem e o que a nuvem tem? Compara as contagens e os identificadores, aponta a causa provável e o que fazer. Sem dados reservados: nas Remunerações e na Previdência Social aparecem só contagens.',
    `<button class="btn prim" id="cf-agora">${R.ic('refresh-ccw-dot')} Conferir Agora</button><button class="btn" id="cf-sinc">${R.ic('arrow-down-up')} Sincronizar e Voltar a Conferir</button>`) +
    `<div id="cf-res"><div class="vazio">${R.ic('loader', 'p roda')} A conferir com a nuvem…</div></div>`;
  const c = R.$('#cf-res');
  const causa = d => {
    const l = [];
    if (d.conflitosPendentes) l.push(`<b>${d.conflitosPendentes} conflito(s) de sincronização</b> à espera de decisão (Sincronização › Estado › Conflitos)`);
    if (d.ultimaSync && d.ultimaSync < R.hoje()) l.push(`a última sincronização deste computador foi em <b>${R.fd(d.ultimaSync)}</b> – pode estar atrasado`);
    if (d.revisaoRemota && d.dataRemota && (d.dataRemota || '').slice(0, 10) > R.hoje()) l.push(`a nuvem tem revisão mais recente (${R.fd(d.dataRemota)})`);
    return l;
  };
  const correr = async () => {
    c.innerHTML = `<div class="vazio">${R.ic('loader', 'p roda')} A conferir com a nuvem…</div>`;
    try {
      const d = await R.api('/api/conferir-aparelhos', { daPagina: true });
      if (d.erro && !d.semNuvem) { c.innerHTML = `<div class="caixa-info aviso">${R.esc(d.erro)}</div>`; return; }
      const dif = (d.colecoes || []).filter(x => !x.mesmoConteudo);
      const causas = causa(d);
      c.innerHTML = `<div class="grelha g4">
        <div class="kpi ${dif.length ? 'alerta' : ''}"><span class="rot">Colecções diferentes da nuvem</span><span class="val">${dif.length}</span><span class="sub">de ${(d.colecoes || []).length}</span></div>
        <div class="kpi ${(d.funcionariosSoNaNuvem || []).length ? 'alerta' : ''}"><span class="rot">Funcionários que só a nuvem tem</span><span class="val">${(d.funcionariosSoNaNuvem || []).length}</span><span class="sub">não chegaram a este computador</span></div>
        <div class="kpi ${(d.funcionariosSoNesteComputador || []).length ? 'alerta' : ''}"><span class="rot">Funcionários só neste computador</span><span class="val">${(d.funcionariosSoNesteComputador || []).length}</span><span class="sub">ainda não subiram</span></div>
        <div class="kpi ${d.conflitosPendentes ? 'perigo' : ''}"><span class="rot">Conflitos por decidir</span><span class="val">${d.conflitosPendentes || 0}</span></div></div>
        ${causas.length ? `<div class="caixa-info aviso" style="margin-top:12px"><b>Causas prováveis</b>: ${causas.join(' · ')}.</div>` : `<div class="caixa-info" style="margin-top:12px">Este computador está em dia com a nuvem: as contagens batem certo e não há conflitos pendentes. Se um registo aparece noutro aparelho e não aqui, a causa mais comum é a sincronização pendente desse aparelho – mande-o sincronizar.</div>`}
        <div class="cartao" style="margin-top:14px"><h3>${R.ic('database')} Contagens por Colecção (este computador × nuvem)</h3>
        <div class="tabela-env"><table class="tab"><thead><tr><th>Colecção</th><th class="num">Neste computador</th><th>Na nuvem</th><th>Conteúdo</th><th>Última alteração na nuvem</th></tr></thead><tbody>
        ${(d.colecoes || []).map(x => `<tr><td>${R.esc(x.colecao)}${x.reservada ? ' <span class="etiqueta azul">reservada</span>' : ''}</td><td class="num">${x.local}</td><td>${x.naNuvem ? '<span class="etiqueta verde">presente</span>' : '<span class="mudo">ausente</span>'}</td><td>${x.mesmoConteudo ? '<span class="etiqueta verde">igual</span>' : '<span class="etiqueta lar">diferente</span>' + (!x.reservada && x.naNuvem && x.chave !== 'utilizadores' && x.chave !== 'mensagens' ? ` <button class="btn peq" data-cf-col="${R.esc(x.chave)}">Ver Diferenças</button>` : '')}</td><td class="mudo">${x.modificado ? R.fd(x.modificado) + (x.porDispositivo ? ' · ' + R.esc(x.porDispositivo) : '') : '–'}</td></tr>`).join('')}</tbody></table></div>
        <p class="mudo">Nas colecções reservadas (Remunerações, Previdência Social) não se comparam nomes nem valores – só a contagem e a marca de conteúdo.</p></div>
        <div class="grelha g2" style="margin-top:14px">
        <div class="cartao"><h3>Só a nuvem tem (${(d.funcionariosSoNaNuvem || []).length})</h3>${(d.funcionariosSoNaNuvem || []).length ? `<p class="mudo">Causa provável: sincronização pendente, apagado aqui (reciclagem) ou conflito por decidir.</p><div class="tabela-env"><table class="tab"><thead><tr><th>Nome</th><th>ID</th><th></th></tr></thead><tbody>${d.funcionariosSoNaNuvem.map(x => `<tr><td>${R.esc(x.nome || '(sem nome)')}</td><td class="mudo">${R.esc(x.id)}</td><td><a href="#/funcionario/${R.esc(x.id)}">abrir</a></td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Nenhum.</div>'}</div>
        <div class="cartao"><h3>Só este computador tem (${(d.funcionariosSoNesteComputador || []).length})</h3>${(d.funcionariosSoNesteComputador || []).length ? `<p class="mudo">Causa provável: sincronização pendente neste computador (o envio sobe na próxima sincronização).</p><div class="tabela-env"><table class="tab"><thead><tr><th>Nome</th><th>ID</th><th></th></tr></thead><tbody>${d.funcionariosSoNesteComputador.map(x => `<tr><td>${R.esc(x.nome || '(sem nome)')}</td><td class="mudo">${R.esc(x.id)}</td><td><a href="#/funcionario/${R.esc(x.id)}">abrir</a></td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Nenhum.</div>'}</div></div>
        ${d.eliminacoesAqui ? `<div class="caixa-info" style="margin-top:12px">Este computador apagou ${d.eliminacoesAqui} ficha(s) (ver Reciclagem). Se a nuvem ainda as mostrar, é porque a apagagem ainda não subiu.</div>` : ''}
        <div class="cartao" style="margin-top:14px"><h3>${R.ic('monitor')} Aparelhos que sincronizam</h3>${(d.aparelhos || []).length ? `<div class="tabela-env"><table class="tab"><thead><tr><th>Aparelho</th><th>Versão</th><th>Última sincronização</th></tr></thead><tbody>${d.aparelhos.map(a => `<tr><td>${R.esc(a.nome)}</td><td>${R.esc(a.versao || '–')}</td><td>${a.ultimaSync ? R.fd(a.ultimaSync) : '–'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">A nuvem ainda não tem aparelhos registados.</div>'}</div>`;
      R.iconizar(c);
      // 2.15.2 (Fase 6.1): segunda etapa – registo a registo, só nas colecções não reservadas
      c.querySelectorAll('[data-cf-col]').forEach(b => b.onclick = async () => {
        b.disabled = true; const t0 = b.textContent; b.textContent = 'A comparar…';
        try {
          const o = await R.api('/api/conferir-aparelhos/colecao?col=' + encodeURIComponent(b.dataset.cfCol), { daPagina: true });
          const lista = (l, f) => l.length ? `<div class="tabela-env" style="max-height:260px"><table class="tab"><tbody>${l.map(f).join('')}</tbody></table></div>` : '<p class="mudo">Nenhum.</p>';
          R.modal({ titulo: 'Diferenças registo a registo – ' + o.colecao, largura: 'largo', corpo: `<p class="mudo" style="margin-top:0">Comparação deste computador com a nuvem (${o.naNuvem} registo(s) na nuvem). Mostram-se os nomes dos campos que diferem, não os valores. Para acertar: «Sincronizar e Voltar a Conferir»; se ficar um conflito, decida-o em Sincronização › Estado › Conflitos.</p>
            <h4>Com conteúdo diferente (${o.diferentes.length})</h4>${lista(o.diferentes, x => `<tr><td>${R.esc(x.resumo)}</td><td><small>${R.esc(x.campos.join(', '))}</small></td><td><span class="etiqueta ${x.maisRecente === 'nuvem' ? 'azul' : x.maisRecente === 'iguais' ? 'cinza' : 'verde'}">mais recente: ${R.esc(x.maisRecente)}</span></td></tr>`)}
            <h4>Só na nuvem (${o.soNaNuvem.length})</h4>${lista(o.soNaNuvem, x => `<tr><td>${R.esc(x.resumo)}</td><td class="mudo">${R.fdh(x.actualizadoEm)}</td></tr>`)}
            <h4>Só neste computador (${o.soNesteComputador.length})</h4>${lista(o.soNesteComputador, x => `<tr><td>${R.esc(x.resumo)}</td><td class="mudo">${R.fdh(x.actualizadoEm)}</td></tr>`)}`, botoes: [{ l: 'Fechar', v: null }] });
        } catch (e) { R.aviso(e.message, 'erro'); }
        finally { b.disabled = false; b.textContent = t0; }
      });
    } catch (e) { c.innerHTML = `<div class="caixa-info perigo">${R.esc(e.message || e)}</div>`; }
  };
  R.$('#cf-agora').onclick = correr;
  R.$('#cf-sinc').onclick = async () => { try { await R.api('/api/sync/agora', { method: 'POST', daPagina: true }); } catch (e) { } correr(); };
  correr();
});

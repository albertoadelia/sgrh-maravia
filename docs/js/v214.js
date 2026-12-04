/* SGRH-Marávia 2.14 – interface das novidades da versão 2.14
   Sincronização quase imediata (actividade e quotas), modo de rede com impressão digital do certificado,
   troca do segredo (revogação de pacotes antigos). Autor: Alberto Adélia Manhice */
'use strict';

/* ---------- B3: a interface diz ao programa se está visível e em uso (ritmo das consultas à nuvem) ---------- */
(function () {
  let ultimaAct = Date.now(), ultimoEnvio = 0;
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => document.addEventListener(ev, () => { ultimaAct = Date.now(); }, { passive: true, capture: true }));
  const enviar = (forcar) => {
    if (!R.eu || window.SGRH_WEB) return;
    const visivel = !document.hidden && Date.now() - ultimaAct < 5 * 60000;
    if (!forcar && Date.now() - ultimoEnvio < 10000) return;
    ultimoEnvio = Date.now();
    R.api('/api/sync/actividade', { method: 'POST', corpo: { visivel } }).catch(() => { });
  };
  setInterval(() => enviar(false), 10000);
  document.addEventListener('visibilitychange', () => enviar(true));
})();

/* ---------- B5: quotas do Google na página de Sincronização ---------- */
R.envolverRota && R.envolverRota('/sincronizacao', async function (el) {
  if (!R.pode('admin')) return;
  const e = R.estadoSync || await R.lerEstadoSync(); if (!e || !e.quota) return;
  const q = e.quota, lim = q.limites || { pedidos: 60000, propriedades: 50000, urlfetch: 20000 };
  const linhas = [['pedidos', 'Pedidos ao script (orçamento próprio)'], ['propriedades', 'Leituras/escritas de propriedades'], ['urlfetch', 'Chamadas externas (assistente)']];
  const pct = k => Math.min(100, Math.round(100 * (+q[k] || 0) / (lim[k] || 1)));
  const alto = linhas.some(([k]) => pct(k) >= 70);
  const c = document.createElement('div'); c.className = 'cartao'; c.style.marginTop = '16px';
  c.innerHTML = `<h3>${R.ic('gauge', 'p')} Utilização do Serviço da Nuvem Hoje</h3>
    <p class="mudo" style="margin-top:0">Modo: <b>${e.modo === 'sempre' ? 'Sempre (quase imediata)' : e.modo === 'perguntar' ? 'Perguntar' : 'Por intervalo'}</b>${e.modo === 'sempre' ? ` · próxima consulta de novidades daqui a cerca de ${e.intervalo || 15} s` : ''}${e.semInternet ? ' · <b>sem Internet</b> – tudo fica guardado neste aparelho e segue sozinho quando a ligação voltar' : ''}.</p>
    ${alto ? '<div class="caixa-info aviso">Uma das quotas gratuitas passou dos 70 %: as consultas abrandaram sozinhas até amanhã.</div>' : ''}
    ${q.segredoFraco ? '<div class="caixa-info aviso">O segredo partilhado com o script é curto (menos de 24 caracteres). Recomenda-se «Trocar o Segredo» (mais abaixo): o programa gera um de 48 caracteres.</div>' : ''}
    <table class="tab"><tbody>${linhas.map(([k, n]) => `<tr><td>${n}</td><td class="num">${R.num(+q[k] || 0)} / ${R.num(lim[k])}</td><td style="width:40%"><div class="barra-q"><span style="width:${pct(k)}%;background:${pct(k) >= 90 ? 'var(--verm)' : pct(k) >= 70 ? 'var(--laranja)' : 'var(--verde)'}"></span></div></td></tr>`).join('')}</tbody></table>
    <p class="mudo" style="margin-bottom:0">Os números vêm do próprio script e contam desde a meia-noite. O Google não publica limite para os pedidos ao script; usa-se um orçamento próprio de 60 000 por dia.</p>`;
  el.appendChild(c); R.iconizar && R.iconizar(c);
});

/* ---------- D3 / A6: trocar o segredo (os pacotes antigos deixam de funcionar quando o antigo sai do script) ---------- */
R.envolverRota && R.envolverRota('/sincronizacao', function (el) {
  if (!R.pode('maximo') || window.SGRH_WEB) return;
  const c = document.createElement('div'); c.className = 'cartao'; c.style.marginTop = '16px';
  c.innerHTML = `<h3>${R.ic('key-round', 'p')} Trocar o Segredo e Revogar Pacotes Antigos</h3>
    <p class="mudo" style="margin-top:0">Use quando um pacote de instalação ou um computador antigo não deve voltar a ligar-se. O segredo novo é gerado aqui; o antigo continua aceite até o apagar do script.</p>
    <ol class="passos-mig"><li>«Gerar Segredo Novo» e copiar o código do script (já leva o segredo novo e o antigo como anterior).</li><li>No script: apagar o código, colar o novo, guardar e publicar uma nova versão.</li><li>«Testar e Aplicar»: este computador passa ao segredo novo e os outros (e a versão Web) mudam sozinhos.</li><li>Quando todos os aparelhos tiverem sincronizado, apague o segredo antigo de <kbd>SEGREDOS_ANTERIORES</kbd> no script e publique: os pacotes e cópias antigos deixam de funcionar. Prepare depois um pacote de instalação novo.</li></ol>
    <div class="accoes"><button class="btn" id="sg-gerar">${R.ic('key-round', 'p')} Gerar Segredo Novo</button><button class="btn prim" id="sg-aplicar">${R.ic('check', 'p')} Testar e Aplicar</button><button class="btn" id="sg-cancelar">Cancelar a Troca</button></div>`;
  el.appendChild(c); R.iconizar && R.iconizar(c);
  c.querySelector('#sg-gerar').onclick = async () => {
    if (!await R.confirmar('Gerar um segredo novo? Só fica em uso depois de «Testar e Aplicar».')) return;
    try {
      const r = await R.api('/api/sync/segredo', { method: 'POST', corpo: { fase: 'gerar' } });
      const cod = R.codigoAppsScript().replace("const SEGREDO = 'mude-este-segredo';", 'const SEGREDO = ' + JSON.stringify(r.segredo) + ';').replace('const SEGREDOS_ANTERIORES = [];', 'const SEGREDOS_ANTERIORES = [' + JSON.stringify(r.anterior) + '];');
      R.modal({ titulo: 'Código do Script com o Segredo Novo', largura: 'mlargo', corpo: `<p class="mudo" style="margin-top:0">Cole este código no script e publique uma nova versão. Depois volte aqui e carregue em «Testar e Aplicar».</p><pre class="codigo" style="max-height:55vh;overflow:auto">${R.esc(cod)}</pre>`, botoes: [{ l: 'Copiar', acc: async () => { await navigator.clipboard.writeText(cod); R.aviso('Código copiado.', 'ok'); return false; } }, { l: 'Fechar', v: null }] });
    } catch (e) { R.erro(e); }
  };
  c.querySelector('#sg-aplicar').onclick = async () => {
    // 2.14.3 (99c): com aparelhos ainda na 2.10, o servidor devolve 409 e o Administrador confirma
    try {
      await R.api('/api/sync/segredo', { method: 'POST', corpo: { fase: 'aplicar' } });
      R.aviso('Segredo novo em uso. Os outros aparelhos mudam na próxima sincronização.', 'ok');
    } catch (e) {
      if (e.status === 409 && await R.confirmar(e.message + '<br><br><b>Confirma mesmo assim a troca do segredo?</b>')) {
        try { await R.api('/api/sync/segredo', { method: 'POST', corpo: { fase: 'aplicar', confirmo: true } }); R.aviso('Segredo novo em uso (com aparelhos antigos por actualizar). Mantenha EXIGIR_V2 = false no script até todos actualizarem.', 'ok'); } catch (e2) { R.erro(e2); }
      } else R.erro(e);
    }
  };
  c.querySelector('#sg-cancelar').onclick = async () => { try { await R.api('/api/sync/segredo', { method: 'POST', corpo: { fase: 'cancelar' } }); R.aviso('Troca cancelada.', 'ok'); } catch (e) { R.erro(e); } };
});

/* ---------- A5: modo de rede – impressão digital do certificado e certificado para instalar ---------- */
R.envolverRota && R.envolverRota('/configuracao', async function (el) {
  if (!R.pode('admin') || window.SGRH_WEB || el.querySelector('#cf-rede')) return;
  let r; try { r = await R.api('/api/rede/certificado'); } catch (e) { return; } // só no próprio computador
  const c = document.createElement('div'); c.className = 'cartao'; c.id = 'cf-rede'; c.dataset.cfGrupo = 'seg';
  c.innerHTML = `<h3>${R.ic('shield-check', 'p')} Segurança – Modo de Rede</h3>
    ${r.activo ? `<p style="margin-top:0">Este computador partilha os dados na rede local em <b>https://${R.esc((r.enderecos || [])[0] || 'este-computador')}:${r.porta}</b>. Só são aceites ligações de redes privadas${(r.redes || []).length ? ' escolhidas (' + R.esc(r.redes.join(', ')) + ')' : ''}.</p>
    <p><b>Impressão digital do certificado (SHA-256):</b><br><kbd style="word-break:break-all;font-size:12px">${R.esc(r.impressao || '(ainda não criado)')}</kbd></p>
    <p class="mudo">No outro computador, antes de escrever a palavra-passe, abra os pormenores do certificado no navegador (cadeado › «A ligação é segura» › certificado) e confirme que a impressão digital é exactamente esta. Melhor ainda: transfira o certificado e instale-o nesse computador como «Autoridades de Certificação de Raiz Fidedignas» – assim o navegador recusa qualquer outro certificado.</p>
    <a class="btn" href="/api/rede/certificado?baixar=1">${R.ic('download', 'p')} Transferir o Certificado</a>`
    : `<p class="mudo" style="margin-top:0">O modo de rede está desligado (acesso só neste computador – o mais seguro). Para o ligar, ver o LEIA-ME (secção «Modo de rede»).</p>`}`;
  const sg = Array.from(el.querySelectorAll('.cartao')).find(x => x.dataset.cfGrupo === 'seg');
  (sg || el.lastElementChild).insertAdjacentElement('afterend', c);
  c.style.display = (R.estado.cfTab || 'inst') === 'seg' ? '' : 'none';
  const bar = el.querySelector('#cf-tabs'); if (bar) bar.addEventListener('click', e => { const a = e.target.closest('[data-cft]'); if (a) c.style.display = a.dataset.cft === 'seg' ? '' : 'none'; });
  R.iconizar && R.iconizar(c);
});

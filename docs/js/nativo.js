/* SGRH-Marávia 2.4 – Janela própria: ficheiros pelas janelas do Windows e PDF directo. Autor: Alberto Adélia Manhice
   Na janela própria do programa (Windows 10/11, WebView2):
   - os documentos Word e Excel, as cópias, a chave e o pacote de instalação são gravados com a janela
     «Guardar como» do Windows, na pasta que o utilizador escolher (o programa lembra a última pasta);
   - depois de gravar aparece «Abrir» (Word, Excel…) e «Mostrar na pasta» (Explorador);
   - os anexos e os documentos da Biblioteca abrem no programa associado do Windows;
   - «Imprimir» passa a oferecer também «Guardar em PDF» (criado directamente, sem a janela de impressão).
   No navegador (outros computadores no modo de rede) tudo continua como antes. */
'use strict';

R.nativo = { disponivel: false, pdf: false, janela: 'navegador' };
const CAB_NATIVO = { 'X-SGRH-Nativo': '1' };

R.nativoPronto = (async () => {
  try {
    const r = await fetch('/api/nativo', { headers: CAB_NATIVO });
    if (r.ok) Object.assign(R.nativo, await r.json());
  } catch (e) { }
  if (R.nativo.disponivel) document.documentElement.classList.add('janela-propria');
  // Reinício depois de uma actualização vinda de uma versão que usava o Edge: pedir a janela própria
  // e fechar esta janela do Edge.
  if (!R.nativo.disponivel && R.nativo.janela === 'navegador' && /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && location.protocol === 'http:') {
    try {
      const j = await fetch('/api/janela/abrir', { method: 'POST' }).then(x => x.json());
      if (j && j.ok && !j.jaAberta) {
        const av = document.createElement('div');
        av.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0d4a36;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;font-family:Segoe UI,Arial,sans-serif;text-align:center;padding:24px';
        av.innerHTML = '<h2 style="margin:0">O SGRH-Marávia passou a abrir numa janela própria</h2><p style="margin:0;max-width:560px">A nova janela está a abrir. Esta janela do Microsoft Edge já não é necessária e pode ser fechada.</p>';
        document.body.appendChild(av);
        setTimeout(() => { try { window.close(); } catch (e) { } }, 2500);
      }
    } catch (e) { }
  }
  return R.nativo;
})();

R.apiNativo = async function (url, corpo, bruto) {
  let r;
  try {
    r = await fetch(url, bruto ? { method: 'POST', headers: CAB_NATIVO, body: bruto }
      : { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, CAB_NATIVO), body: JSON.stringify(corpo || {}) });
  } catch (e) { throw new Error('Sem ligação ao programa. O programa foi encerrado?'); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { R.mostrarEntrada && R.mostrarEntrada('A sua sessão expirou. Entre novamente.'); throw new Error('Sessão expirada'); }
  if (!r.ok) throw new Error(d.erro || ('Erro ' + r.status));
  return d;
};

/* Aviso de ficheiro gravado, com «Abrir» e «Mostrar na pasta» */
R.avisoGravado = function (res) {
  if (!res || res.cancelado || !res.caminho) return;
  const el = document.createElement('div');
  el.className = 'aviso ok aviso-ficheiro';
  el.innerHTML = `${R.ic('check')}<span class="af-txt"><b></b><small></small></span>
    <span class="af-bts"><button class="btn peq" data-a="abrir">${R.ic('file-text', 'p')} Abrir</button><button class="btn peq" data-a="pasta">${R.ic('folder-open', 'p')} Mostrar na Pasta</button><button class="btn-icone" data-a="x" title="Fechar">${R.ic('x')}</button></span>`;
  el.querySelector('b').textContent = 'Gravado: ' + res.nome;
  el.querySelector('small').textContent = res.pasta || '';
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
    if (b.dataset.a === 'x') return el.remove();
    try { await R.apiNativo('/api/nativo/abrir', { caminho: res.caminho, pasta: b.dataset.a === 'pasta' }); el.remove(); } catch (e) { R.erro(e); }
  });
  R.$('#avisos').appendChild(el);
  setTimeout(() => el.remove(), 15000);
};

R.guardarNativo = async function (nome, blob) {
  const res = await R.apiNativo('/api/nativo/guardar?nome=' + encodeURIComponent(nome), null, blob);
  R.avisoGravado(res);
  return res;
};

/* R.baixar: na janela própria usa «Guardar como»; no navegador transfere como antes */
R._baixarNavegador = R.baixar;
R.baixar = function (nome, conteudo, tipo = 'application/octet-stream') {
  if (!R.nativo.disponivel) return R._baixarNavegador(nome, conteudo, tipo);
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  return R.guardarNativo(nome, blob).catch(e => R.erro(e));
};

/* Ligações para ficheiros servidos pelo programa (chave, cópias, pacote, anexos, Biblioteca) */
const RE_GRAVAR = /^\/api\/(chave-copias|copias\/|pacote-instalacao|pacote-dados|versao-web)|[?&]baixar=1/;
const RE_ABRIR = /^\/(anexos|biblioteca|fotos-utilizadores)\//;
document.addEventListener('click', e => {
  if (!R.nativo.disponivel || e.defaultPrevented || e.button !== 0) return;
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  const u = new URL(a.getAttribute('href'), location.href);
  if (u.origin !== location.origin) return;
  const rel = u.pathname + u.search;
  if (RE_GRAVAR.test(rel)) {
    e.preventDefault();
    R.apiNativo('/api/nativo/guardar-url', { url: rel }).then(R.avisoGravado).catch(R.erro);
  } else if (RE_ABRIR.test(u.pathname) && (a.target === '_blank' || a.hasAttribute('download'))) {
    e.preventDefault();
    const nome = a.dataset.nome || (a.textContent || '').trim();
    R.aviso('A abrir no programa do Windows…');
    R.apiNativo('/api/nativo/abrir-url', { url: rel, nome: /\.[a-z0-9]{2,5}$/i.test(nome) ? nome : '' }).catch(R.erro);
  }
}, true);

/* Janela «Abrir» do Windows: devolve { nome, bytes(Uint8Array), texto() } ou null */
R.escolherNativo = async function (titulo, extensoes, maxMB) {
  const r = await R.apiNativo('/api/nativo/escolher', { titulo, extensoes, maxMB });
  if (!r || r.cancelado) return null;
  const bin = atob(r.conteudo); const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return { nome: r.nome, bytes: b, texto: () => new TextDecoder('utf-8').decode(b), ficheiro: () => new File([b], r.nome) };
};

/* PDF directo: o documento é posto numa área própria da janela e o programa cria o PDF */
R.guardarPDF = async function (html, titulo = 'SGRH-Marávia', paisagem = false, op = {}) {
  const area = document.createElement('div');
  area.id = 'area-pdf';
  area.innerHTML = `<style media="print">${R.cssImpressao}${paisagem ? '@page{size:A4 landscape}' : '@page{size:A4}'}</style>${html}`;
  document.body.appendChild(area);
  document.body.classList.add('modo-pdf');
  const tituloAntigo = document.title; document.title = titulo;
  try {
    const imgs = Array.from(area.querySelectorAll('img'));
    await Promise.all(imgs.map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; })));
    await new Promise(r => setTimeout(r, 120));
    const res = await R.apiNativo('/api/nativo/pdf', { nome: titulo, titulo, paisagem, assunto: op.assunto || titulo, palavras: op.palavras || ('RH; SDEJT; Marávia; ' + titulo), categoria: op.categoria || '' });
    R.avisoGravado(res);
    return res;
  } finally {
    area.remove(); document.body.classList.remove('modo-pdf'); document.title = tituloAntigo;
  }
};

/* Imprimir: na janela própria pergunta se quer o PDF directo ou a impressora */
R._imprimirNavegador = R.imprimir;
R.imprimir = async function (html, titulo = 'SGRH-Marávia', paisagem = false) {
  if (!R.nativo.pdf) return R._imprimirNavegador(html, titulo, paisagem);
  const r = await R.modal({
    titulo: 'Imprimir ou guardar em PDF', largura: 'estreito',
    corpo: `<p style="margin-top:0">«${R.esc(titulo)}»</p><p class="mudo">«Guardar em PDF» cria o ficheiro directamente, na pasta que escolher. «Imprimir» abre a janela de impressão.</p>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Imprimir', v: 'imp' }, { l: 'Guardar em PDF', cls: 'prim', v: 'pdf' }]
  });
  if (r === 'imp') return R._imprimirNavegador(html, titulo, paisagem);
  if (r === 'pdf') { try { await R.guardarPDF(html, titulo, paisagem); } catch (e) { R.erro(e); } }
};

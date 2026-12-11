/* SGRH-Marávia 2.0 – núcleo: API, estado, temas, ícones, impressão, Word e Excel. Autor: Alberto Adélia Manhice */
'use strict';
const R = window.R = {
  versao: '2.21.0',
  dados: {}, idx: {}, cfg: {}, eu: null, estado: {}, modulos: {}, rotas: [], q: new URLSearchParams(),
  COLS: ['funcionarios', 'unidades', 'movimentos', 'ausencias', 'avaliacoes', 'formacoes', 'requisicoes', 'quadro', 'documentos', 'anexos', 'potencial', 'agenda', 'utilizadores', 'planificacao', 'processos', 'excepcoes', 'sugestoes', 'relatorios', 'previdencia', 'provasVida', 'remuneracoes'],
};

/* ---------------- API ---------------- */
// 2.14.7 (auditoria P1): token CSRF lido do cookie sgrh_csrf (o servidor confirma contra a sessão).
// 2.15.0 (Fase 0.0): aceita-se QUALQUER script a partir deste protocolo (o script anuncia um
// protocolo fixo enquanto só acrescentar acções). O programa (Go) tem o mesmo mínimo em versaoScriptMinima.
R.versaoScriptMinima = '2.14.8';
R.cmpVersoes = (a, b) => { const x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; };
R.scriptCompativel = v => !!v && (v === R.versao || R.cmpVersoes(v, R.versaoScriptMinima) >= 0);
R.versoesScriptCompativeis = ['2.14.8', '2.14.9', '2.15.0', '2.15.2', '2.16.0', '2.16.1', '2.17.0', '2.18.0', '2.19.0', '2.20.0', '2.21.0']; // (compatibilidade com código antigo)
// 2.15.0 (0.5): o nome do cookie leva a porta (sgrh_csrf_8732), como o cookie da sessão – dois
// SGRH-Marávia no mesmo computador já não se expulsam um ao outro.
R.csrfToken = function () {
  const nome = 'sgrh_csrf' + (location.port ? '_' + location.port : '');
  const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + nome + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : '';
};
/* 2.14.9 (correcção de raiz): desde a 2.14.7 o programa exige o cabeçalho X-SGRH-CSRF em todo o
   pedido que altera dados, mas vários botões falavam com o programa por fetch/XHR directo, sem ele:
   desbloquear o ecrã («palavra-passe errada»), Biblioteca («Failed to fetch»), anexar ao Processo
   Digital, publicar versão («a ligação caiu a meio do envio»), «Guardar como» na janela própria
   (Preparar a Pasta do Site → «Erro 403»), restauro, pacote de dados, sair, pulso… O cabeçalho passa a
   ser acrescentado AQUI, uma só vez, a qualquer pedido do mesmo sítio a /api/ que altere dados – nenhum
   botão, antigo ou novo, volta a esquecê-lo. */
R._precisaCsrf = function (url, metodo) {
  const m = String(metodo || 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  try { const u = new URL(url, location.href); return u.origin === location.origin && /\/api\//.test(u.pathname); } catch (e) { return false; }
};
(function () {
  const f0 = window.fetch.bind(window);
  window.fetch = function (entrada, opcoes) {
    try {
      const url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || String(entrada || '');
      const metodo = (opcoes && opcoes.method) || (entrada && typeof entrada === 'object' && entrada.method) || 'GET';
      if (R._precisaCsrf(url, metodo)) {
        const tok = R.csrfToken();
        if (tok) {
          const h = new Headers((opcoes && opcoes.headers) || (entrada && typeof entrada === 'object' && entrada.headers) || undefined);
          if (!h.has('X-SGRH-CSRF')) h.set('X-SGRH-CSRF', tok);
          opcoes = Object.assign({}, opcoes || {}, { headers: h });
        }
      }
    } catch (e) { }
    return f0(entrada, opcoes);
  };
  const XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send, XH = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.open = function (metodo, url) { this._sgrh = { metodo, url, csrf: false }; return XO.apply(this, arguments); };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { if (this._sgrh && /^x-sgrh-csrf$/i.test(k)) this._sgrh.csrf = true; return XH.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () {
    const s = this._sgrh;
    if (s && !s.csrf && R._precisaCsrf(s.url, s.metodo)) { const tok = R.csrfToken(); if (tok) XH.call(this, 'X-SGRH-CSRF', tok); }
    return XS.apply(this, arguments);
  };
})();
/* 2.14.9: envio de ficheiros COM barra de progresso que funciona nos dois mundos. No programa usa XHR
   (progresso real); na versão Web publicada o XHR não passa pelo motor do navegador (só o fetch é
   atendido por ele) e ia parar ao alojamento – o «Erro 404 ao Anexar ao Processo Digital». Aí o envio
   segue por fetch, que o motor atende. Devolve { status, dados }. */
R.enviarComProgresso = function (url, fd, aoProgresso, metodo = 'POST') {
  const web = !!(window.SGRH_WEB_INTERNO && window.SGRH_WEB_INTERNO.modo && window.SGRH_WEB_INTERNO.modo() === 'web');
  if (web) {
    aoProgresso && aoProgresso(0.3);
    return fetch(url, { method: metodo, body: fd }).then(async r => { aoProgresso && aoProgresso(1); let d = {}; try { d = await r.json(); } catch (e) { } return { status: r.status, dados: d }; })
      .catch(() => { const e = new Error('Sem ligação: o ficheiro não foi enviado. Tente de novo.'); e.rede = true; throw e; });
  }
  return new Promise((ok, falha) => {
    const x = new XMLHttpRequest(); x.open(metodo, url);
    if (aoProgresso) x.upload.onprogress = e => { if (e.lengthComputable) aoProgresso(e.loaded / e.total); };
    x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch (e) { d = { erro: (x.responseText || '').trim().slice(0, 300) }; } ok({ status: x.status, dados: d, xhr: x }); };
    x.onerror = () => { const e = new Error('A ligação ao programa caiu a meio do envio.'); e.rede = true; falha(e); };
    x.send(fd);
  });
};
R.api = async function (url, opcoes = {}) {
  const o = Object.assign({ headers: {} }, opcoes);
  if (o.corpo !== undefined) { o.body = JSON.stringify(o.corpo); o.headers['Content-Type'] = 'application/json'; delete o.corpo; }
  // 2.14.7 (auditoria P1): todo o pedido que altera dados leva o cabeçalho X-SGRH-CSRF
  const metodo = (o.method || 'GET').toUpperCase();
  if (metodo !== 'GET' && metodo !== 'HEAD' && metodo !== 'OPTIONS') o.headers['X-SGRH-CSRF'] = R.csrfToken();
  let resp;
  // 2.7 – «daPagina»: o pedido fica ligado à página aberta e é cancelado, sem erro, ao mudar de página
  if (o.daPagina) { if (R._abortNav) o.signal = R._abortNav.signal; delete o.daPagina; }
  for (let tent = 0; ; tent++) {
    try { resp = await fetch(url, o); break; }
    catch (e) {
      if (e.name === 'AbortError') { const x = new Error('Cancelado'); x.cancelado = true; x.name = 'AbortError'; throw x; }
      if (tent < 2) { await new Promise(r => setTimeout(r, 600 * (tent + 1))); continue; }
      R.avisoLigacaoInterna && R.avisoLigacaoInterna();
      const x = new Error('O pedido não obteve resposta do programa (pode estar ocupado). Tente de novo dentro de instantes.'); x.ligacaoInterna = true; throw x;
    }
  }
  let dados = null;
  const tipo = resp.headers.get('Content-Type') || '';
  if (tipo.includes('json')) dados = await resp.json(); else dados = await resp.text();
  // 2.16.1: enquanto o navegador está a ser preparado (ou sem ninguém dentro), um 401 de um pedido de fundo
  // não é «sessão expirada» – não se mostra o aviso por cima do ecrã de entrada
  if (resp.status === 401 && !url.includes('/api/entrar')) { const aPreparar = !!document.getElementById('web-prog') || !R.eu; if (!aPreparar) { R.mostrarEntrada && R.mostrarEntrada('A sua sessão expirou. Entre novamente.'); } const e = new Error(aPreparar ? 'A preparar…' : 'Sessão expirada'); e.cancelado = aPreparar; throw e; }
  if (resp.status === 423) { R.mostrarBloqueio && R.mostrarBloqueio('Sessão bloqueada'); const e = new Error('Sessão bloqueada'); e.cancelado = true; throw e; }
  if (!resp.ok) { const e = new Error((dados && dados.erro) || ('Erro ' + resp.status)); e.status = resp.status; e.dados = dados; throw e; } // 2.14 – o resto da resposta fica disponível
  return dados;
};
R.enviarFicheiro = async function (url, campos) {
  const fd = new FormData(); Object.entries(campos).forEach(([k, v]) => { if (v != null) fd.append(k, v); });
  let r;
  try { r = await fetch(url, { method: 'POST', body: fd, headers: { 'X-SGRH-CSRF': R.csrfToken() } }); }
  catch (e) { throw new Error('O ficheiro não chegou ao programa: o Windows ou o navegador não deixou lê-lo. Copie-o para o Ambiente de Trabalho e tente de novo' + (campos.chave ? ', ou cole o conteúdo da chave na caixa de texto.' : '.')); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || ('Erro ' + r.status));
  return d;
};

R.carregarTudo = async function () {
  const t = await R.api('/api/tudo');
  for (const c of R.COLS) R.dados[c] = t[c] || [];
  R.cfg = Object.assign({}, R.CFG_PADRAO, t.configuracao || {});
  R.cfg.instituicao = Object.assign({}, R.CFG_PADRAO.instituicao, (t.configuracao || {}).instituicao || {});
  R.normCfg && R.normCfg(R.cfg);
  R.reindexar();
};
R.reindexar = function (col) {
  for (const c of (col ? [col] : R.COLS)) { const m = new Map(); for (const d of (R.dados[c] || [])) m.set(d.id, d); R.idx[c] = m; }
};
R.porId = (col, id) => (R.idx[col] && R.idx[col].get(id)) || null;

R.gravar = async function (col, doc, silencioso) {
  const r = await R.api('/api/col/' + col, { method: 'POST', corpo: doc });
  const lista = Array.isArray(r) ? r : [r];
  for (const d of lista) { const i = R.dados[col].findIndex(x => x.id === d.id); if (i >= 0) R.dados[col][i] = d; else R.dados[col].push(d); }
  R.reindexar(col);
  if (!silencioso) R.aviso('Gravado com sucesso.', 'ok');
  R.actualizarAlertas && R.actualizarAlertas();
  return r;
};
R.eliminar = async function (col, id) {
  await R.api('/api/col/' + col + '/' + encodeURIComponent(id), { method: 'DELETE' });
  R.dados[col] = R.dados[col].filter(x => x.id !== id);
  R.reindexar(col);
  R.actualizarAlertas && R.actualizarAlertas();
};
R.gravarConfig = async function (cfg) {
  const r = await R.api('/api/configuracao', { method: 'POST', corpo: cfg });
  R.cfg = Object.assign({}, R.CFG_PADRAO, r);
  R.cfg.instituicao = Object.assign({}, R.CFG_PADRAO.instituicao, r.instituicao || {});
  R.normCfg && R.normCfg(R.cfg);
  R.aviso('Configuração gravada.', 'ok');
};
R.ehMaximo = () => !!R.eu && R.eu.perfil === 'Administrador' && R.eu.maximo === true;
R.temAcesso = a => !!R.eu && (R.ehMaximo() || (R.eu.acessos || []).includes(a));
/* 2.14.3 (103/101): detecção de plataforma para adaptar a interface (alvos de toque, navegação,
   menus) e a opção «Página Inicial» nas Preferências. */
R.eTelemovel = () => /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|Opera Mini/i.test(navigator.userAgent || '') || (window.matchMedia && matchMedia('(max-width:760px)').matches);
R.eTablet = () => /iPad|Tablet|PlayBook|Silk/i.test(navigator.userAgent || '') || (/Android/i.test(navigator.userAgent || '') && !(window.matchMedia && matchMedia('(max-width:760px)').matches));
R.escolherPaginaInicial = async function () {
  const rotas = []; R.MENU.forEach(([g, l]) => l.forEach(([h, ic, t]) => rotas.push([h, t])));
  const actual = (R.eu && R.eu.prefs && R.eu.prefs.inicio) || '#/painel';
  const r = await R.modal({
    titulo: 'Página Inicial', largura: 'estreito',
    corpo: `<p class="mudo" style="margin-top:0">A página que abre quando você entra no programa (só para a sua conta).</p><div class="form"><div class="campo w6"><label>Página inicial</label><select id="pi-s">${rotas.map(([h, t]) => `<option value="${h}" ${h === actual ? 'selected' : ''}>${R.esc(t)}</option>`).join('')}</select></div></div>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Guardar', cls: 'prim', acc: m => m.querySelector('#pi-s').value }]
  });
  if (!r) return;
  R.eu.prefs = Object.assign({}, (R.eu && R.eu.prefs) || {}, { inicio: r });
  try { await R.api('/api/eu/preferencias', { method: 'POST', corpo: { inicio: r } }); R.aviso('Página inicial guardada.', 'ok'); } catch (e) { R.aviso(e.message, 'erro'); }
};
/* 2.14.3 (69): pedir a palavra-passe de quem faz a acção (confirmação de acções sensíveis).
   Devolve a palavra-passe escrita, ou null se cancelou. */
R.pedirPalavraPasse = function (titulo, texto) {
  return R.modal({
    titulo, largura: 'estreito',
    corpo: `<p style="margin-top:0;line-height:1.5">${texto || ''}</p><div class="form"><div class="campo w6"><label>Palavra-passe</label><input type="password" id="pp-s" autocomplete="current-password"></div></div>`,
    aoAbrir: m => { const i = m.querySelector('#pp-s'); if (i) { i.focus(); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = m.querySelector('.btn.prim'); if (b) b.click(); } }; } },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Confirmar', cls: 'prim', v: true, acc: m => m.querySelector('#pp-s').value }]
  }).then(r => typeof r === 'string' ? r : (r === true ? '' : null));
};
R.pode = function (accao) {
  const p = R.eu && R.eu.perfil;
  if (accao === 'maximo') return R.ehMaximo();
  if (accao === 'previdencia') return R.temAcesso('previdencia') || R.temAcesso('confidencial');
  if (accao === 'remuneracoes') return R.temAcesso('remuneracoes'); // 2.13 – recibos de salário
  if (p === 'Administrador') return true;
  if (p === 'Técnico Sénior') return accao !== 'admin'; // 2.13 – gere tudo menos contas, ligação e publicação
  if (p === 'Técnico de RH') return accao !== 'admin' && accao !== 'gestor';
  return accao === 'ver';
};

/* ---------------- Utilitários ---------------- */
R.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
R.$ = (sel, el = document) => el.querySelector(sel);
R.$$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
R.semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
R.chave = s => R.semAcento(s).replace(/[^a-z0-9]/g, '');
R.num = (n, d = 0) => (n == null || n === '' || isNaN(n)) ? '' : Number(n).toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d });
R.mt = n => (n == null || isNaN(n)) ? '' : Number(n).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' MT';
R.pct = (a, b) => b ? (100 * a / b).toLocaleString('pt-PT', { maximumFractionDigits: 1 }) + '%' : '–';
R.uniq = arr => Array.from(new Set(arr.filter(v => v !== '' && v != null))).sort((a, b) => String(a).localeCompare(String(b), 'pt'));
R.contar = (arr, f) => { const m = {}; for (const x of arr) { const k = f(x) || '(não indicado)'; m[k] = (m[k] || 0) + 1; } return m; };
R.ordenarPor = (arr, f) => arr.slice().sort((a, b) => { const x = f(a), y = f(b); return (x > y) - (x < y); });
R.titulo = s => String(s || '').toLowerCase().split(' ').map((w, i) => (i > 0 && ['e', 'de', 'do', 'da', 'dos', 'das', 'em', 'a', 'o', 'por', 'para', 'com'].includes(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/* Nome próprio: «JOÃO DOS SANTOS» → «João dos Santos» (partículas em minúscula) */
R.nomeProprio = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().split(' ').map((w, i) => (i > 0 && ['de', 'da', 'do', 'dos', 'das', 'e'].includes(w)) ? w : w.split(/([-'`´’])/).map(p => p.length > 1 || /[a-zà-ú]/.test(p) ? p.charAt(0).toUpperCase() + p.slice(1) : p).join('')).join(' ');
R.nn = n => String(n).padStart(2, '0');
R.pct = (a, b) => b ? R.num(100 * a / b, 1) + '%' : '–';
R.DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
// 2.5: «Domingo, 29 de Novembro às 06:30» (só o dia da semana e o mês com maiúscula)
R.dataHoraExtenso = d => `${R.DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${R.MESES[d.getMonth()]} às ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
R.MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
R.hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
R.data = s => { if (!s) return null; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
R.iso = d => d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '';
/* 2.14.5 (114): a data de aposentação por limite de idade era USADA (Relatório Periódico,
   Previsão de Aposentações, assistente de redacção) mas nunca estava DEFINIDA – por isso o
   rascunho do Relatório Periódico aparecia vazio (o gerador falhava ao meio). Lei n.º 10/2026
   (altera o art. 176 do EGFAE): o limite é «idadeAposentacao» (65 anos, ambos os sexos) e o
   efeito dá-se no aniversário em que o limite se completa. */
R.dataAposentacao = f => {
  if (!f || !f.dataNasc) return '';
  const d = R.data(f.dataNasc);
  if (!d) return '';
  const lim = +(R.cfg && R.cfg.idadeAposentacao) || 65;
  return R.iso(new Date(d.getFullYear() + lim, d.getMonth(), d.getDate()));
};
R.agoraISO = () => { const d = new Date(), p = x => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }; // 2.14.1 (pedido 37): uma única forma de guardar horas, na hora do aparelho
R.dataISODeslocada = dias => { const d = new Date(Date.now() + dias * 864e5); return R.iso(d); };
/* 2.14.1 (pedido 60, R-05) – construtor único de HTML com escape obrigatório:
   R.html`<b>${x}</b>` escapa TODAS as interpolações; para HTML já confiável (ícones, marcações
   construídas pelo próprio programa) usa-se R.bruto(...). Novas páginas devem preferir R.html. */
R.bruto = s => ({ __htmlBruto: String(s == null ? '' : s) });
R.html = function (partes, ...vals) {
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  let out = '';
  partes.forEach((p, i) => { out += p; if (i < vals.length) { const v = vals[i]; out += (v && v.__htmlBruto) ? v.__htmlBruto : esc(v); } });
  return out;
};
R.fd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); };
R.fdh = s => { if (!s) return ''; const [d, h] = String(s).split('T'); return R.fd(d) + (h ? ' ' + h.slice(0, 5) : ''); };
R.extenso = s => { const d = R.data(s); return d ? d.getDate() + ' de ' + R.MESES[d.getMonth()] + ' de ' + d.getFullYear() : ''; };
R.anosEntre = (a, b) => {
  const d1 = typeof a === 'string' ? R.data(a) : a, d2 = typeof b === 'string' ? R.data(b) : (b || new Date());
  if (!d1 || !d2) return null;
  let n = d2.getFullYear() - d1.getFullYear();
  if (d2.getMonth() < d1.getMonth() || (d2.getMonth() === d1.getMonth() && d2.getDate() < d1.getDate())) n--;
  return n;
};
R.anosDec = (a, b) => { const d1 = R.data(a), d2 = b ? R.data(b) : new Date(); if (!d1 || !d2) return null; return (d2 - d1) / (365.2425 * 864e5); };
R.somarAnos = (s, n) => { const d = R.data(s); if (!d) return ''; d.setFullYear(d.getFullYear() + n); return R.iso(d); };
R.somarDias = (s, n) => { const d = R.data(s); if (!d) return ''; d.setDate(d.getDate() + n); return R.iso(d); };
R.diasAte = s => { const d = R.data(s); if (!d) return null; const h = R.data(R.hoje()); return Math.round((d - h) / 864e5); };
R.tempoTexto = anos => { if (anos == null) return '–'; const a = Math.floor(anos), m = Math.floor((anos - a) * 12); return a + ' a' + (m ? ' ' + m + ' m' : ''); };
R.FERIADOS_FIXOS = ['01-01', '02-03', '04-07', '05-01', '06-25', '09-07', '09-25', '10-04', '12-25'];
R.diasUteis = (ini, fim) => {
  const a = R.data(ini), b = R.data(fim); if (!a || !b || b < a) return 0;
  // 2.13 – feriados anuais (MM-DD) e tolerâncias de ponto de um só ano (AAAA-MM-DD)
  const fer = new Set((R.cfg.feriadosLista && R.cfg.feriadosLista.length ? R.cfg.feriadosLista.map(x => x.data) : (R.cfg.feriados || R.FERIADOS_FIXOS)));
  let n = 0; const d = new Date(a);
  while (d <= b) { const w = d.getDay(); const md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (w !== 0 && w !== 6 && !fer.has(md) && !fer.has(d.getFullYear() + '-' + md)) n++; d.setDate(d.getDate() + 1); }
  return n;
};
R.diasCorridos = (ini, fim) => { const a = R.data(ini), b = R.data(fim); if (!a || !b || b < a) return 0; return Math.round((b - a) / 864e5) + 1; };

/* ---------------- Ícones (Lucide, ISC) ---------------- */
R.ic = (n, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="icones.svg#i-${n}"></use></svg>`;
R.EMOJI_IC = { '🪪': 'user-check', '📅': 'calendar-days', '🛡️': 'shield-plus', '📊': 'layout-dashboard', '👥': 'users', '🏫': 'school', '🗓️': 'calendar-days', '🗓': 'calendar-days', '🔁': 'repeat', '🕒': 'clock', '🗂️': 'folder-open', '🎓': 'graduation-cap', '⭐': 'star', '📈': 'trending-up', '🧓': 'hourglass', '🧮': 'calculator', '📑': 'chart-column', '📝': 'file-text', '📚': 'library', '📖': 'book-open', '📥': 'download', '🔐': 'key-round', '🧾': 'scroll-text', '💾': 'hard-drive-download', '⚙️': 'settings', '＋': 'plus', '✏️': 'pencil', '🖨': 'printer', '⬇': 'file-down', '⬆': 'upload', '📎': 'paperclip', '📄': 'file-text', '🏛️': 'building-2', '🔚': 'log-out', '🔄': 'refresh-cw', '➕': 'plus', '↗️': 'arrow-right', '🧭': 'map-pin', '📍': 'map-pin', '🏖️': 'sun', '✉️': 'mail', '📋': 'clipboard-list', '👶': 'users', '🚪': 'log-out', '🧹': 'badge-check', '📕': 'book-open', '📗': 'file-spreadsheet', '📘': 'file-text', '⇄': 'git-merge', '↻': 'refresh-cw', 'ℹ': 'info', '🔑': 'key-round', '↩': 'log-out', '⏻': 'power', '⏰': 'triangle-alert', '⏳': 'hourglass', '📌': 'info', '🏥': 'clock', '📅': 'calendar-days', '🔔': 'bell', '📦': 'download', '📤': 'upload', '🗺️': 'map', '💡': 'message-square-plus', '✔': 'check', '🔒': 'lock', '☁️': 'cloud-upload', '🎨': 'palette', '💼': 'briefcase', '👤': 'user' };
R.iconizar = function (raiz = document) {
  const re = /^\s*(🗓️|🗂️|⚙️|✏️|🏛️|↗️|🏖️|✉️|🗺️|☁️|[←-⯿\u{1F300}-\u{1FAFF}＋]️?)\s*/u;
  raiz.querySelectorAll('.btn, .separadores a, h3, .alerta-item .ic, .biblio-item .ic, .kpi .rot, .m-rodape button, label').forEach(el => {
    const n = el.firstChild; if (!n || n.nodeType !== 3) return;
    const m = re.exec(n.nodeValue); if (!m) return;
    const nome = R.EMOJI_IC[m[1]] || R.EMOJI_IC[m[1].replace('️', '')];
    if (!nome) return;
    n.nodeValue = n.nodeValue.slice(m[0].length);
    el.insertAdjacentHTML('afterbegin', R.ic(nome, 'p') + (el.classList.contains('ic') ? '' : ' '));
  });
};

/* ---------------- Temas ---------------- */
R.TEMAS = [
  ['moderno', 'Moderno (padrão)', ['#ffffff', '#13684b', '#c9a227', '#f6f7f8']],
  ['leitura', 'Leitura (papel, letra maior)', ['#f4ecd8', '#5b4636', '#a0522d', '#fbf6ea']],
  ['floresta', 'Floresta', ['#0d4a36', '#1d8a63', '#c9a227', '#f2f5f4']],
  ['claro', 'Claro', ['#ffffff', '#2563eb', '#f59e0b', '#f5f7fb']],
  ['escuro', 'Escuro', ['#0b1013', '#34d399', '#fbbf24', '#171f24']],
  ['meia-noite', 'Meia-Noite', ['#070b17', '#60a5fa', '#f472b6', '#121a30']],
  ['oceano', 'Oceano', ['#082f49', '#0ea5e9', '#14b8a6', '#f0f6fa']],
  ['terracota', 'Terracota', ['#431407', '#ea580c', '#a16207', '#faf6f2']],
  ['ardosia', 'Ardósia', ['#1e1b2e', '#8b5cf6', '#0d9488', '#f4f4f7']],
  ['mocambique', 'Moçambique', ['#111111', '#007a48', '#e8b100', '#d21034']],
  ['alto-contraste', 'Alto Contraste', ['#000000', '#0033cc', '#ffff00', '#ffffff']],
];
R.aplicarTema = function (t) {
  t = R.TEMAS.some(x => x[0] === t) ? t : 'moderno';
  document.documentElement.dataset.tema = t;
  try { localStorage.setItem('sgrh-tema', t); } catch (e) { }
  R.temaActual = t;
  if (window.Chart) R.configurarGraficos();
};
/* 2.14.2 (98): troca de tema ANIMADA – o tema novo entra numa varredura diagonal (135°) com uma
   faixa de luz suave na fronteira, cobrindo o ecrã em cerca de meio segundo (View Transitions,
   document.startViewTransition, sem bibliotecas novas). A varredura parte do botão clicado
   (projectado no eixo da diagonal) ou, por omissão, de um canto. Com «Reduzir animações»
   (Acessibilidade) ou prefers-reduced-motion a troca é INSTANTÂNEA; onde a API não existe há um
   esvaimento de 200 ms. No arranque NÃO há animação: quem arranca usa R.aplicarTema directamente. */
R.trocarTema = function (t, origem) {
  const h = document.documentElement;
  const movimentoOk = !h.classList.contains('menos-animacoes') && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const aplicar = () => R.aplicarTema(t);
  if (!movimentoOk) return aplicar();
  const esvair = () => { // document.startViewTransition indisponível: esvaimento de 200 ms
    h.classList.add('tema-transicao', 'tema-esvai');
    setTimeout(aplicar, 100);
    setTimeout(() => h.classList.remove('tema-esvai'), 210);
    setTimeout(() => h.classList.remove('tema-transicao'), 340);
  };
  if (typeof document.startViewTransition !== 'function') return esvair();
  try {
    // início da varredura: centro do botão projectado no eixo da diagonal de 135° (0 = canto
    // superior esquerdo, 1 = canto inferior direito); sem botão, começa num canto
    let d = 0;
    const r = origem && origem.getBoundingClientRect ? origem.getBoundingClientRect() : null;
    if (r && (r.width || r.height)) {
      const x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
      d = ((x0 / Math.max(1, innerWidth)) + (y0 / Math.max(1, innerHeight))) / 2;
    }
    h.style.setProperty('--vt-origem', Math.round(Math.max(0, Math.min(1, d)) * 130 - 15) + '%');
    document.startViewTransition(aplicar);
  } catch (e) { esvair(); }
};
R.cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
R.coresTema = () => ['--g1', '--g2', '--g3', '--g4', '--g5', '--g6', '--g7', '--g8'].map(R.cssVar);
R.escolherTema = async function () {
  const r = await R.modal({
    titulo: 'Tema de cores', largura: 'largo', fecharFora: true,
    corpo: `<p class="mudo" style="margin-top:0">O tema fica guardado no seu perfil e aplica-se em qualquer computador onde entrar.</p><div class="temas">${R.TEMAS.map(([k, l, c]) => `<button class="tema-op ${k === R.temaActual ? 'activo' : ''}" data-t="${k}"><div class="amostra">${c.map(x => `<i style="background:${x}"></i>`).join('')}</div><b>${l}</b></button>`).join('')}</div>`,
    aoAbrir: (m, fechar) => m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { R.trocarTema(b.dataset.t, b); fechar(b.dataset.t); }),
    botoes: [{ l: 'Leitura e Acessibilidade…', acc: () => { setTimeout(() => R.opcoesAcessibilidade(), 50); } }, { l: 'Fechar', v: null }]
  });
  if (r && R.eu) { R.eu.tema = r; R.api('/api/eu', { method: 'POST', corpo: { tema: r } }).catch(() => { }); R.encaminhar(); }
};
try { R.aplicarTema(localStorage.getItem('sgrh-tema') || 'moderno'); } catch (e) { }

/* ---------------- Interface base ---------------- */
R.aviso = function (msg, tipo = '') {
  const el = document.createElement('div');
  el.className = 'aviso ' + tipo; el.innerHTML = R.ic(tipo === 'erro' ? 'triangle-alert' : tipo === 'ok' ? 'check' : 'info') + '<span></span>';
  el.querySelector('span').textContent = msg;
  R.$('#avisos').appendChild(el);
  setTimeout(() => el.remove(), tipo === 'erro' ? 8000 : 3500);
};
R.erro = e => { if (e && e.cancelado) return; console.error(e); R.aviso(e && e.message ? e.message : String(e), 'erro'); };

R.modal = function ({ titulo, corpo = '', botoes, largura = '', aoAbrir, fecharFora = false }) {
  return new Promise(resolve => {
    const fundo = document.createElement('div');
    fundo.className = 'fundo-modal';
    const bts = (botoes || [{ l: 'Fechar', v: null }]).filter(Boolean);
    fundo.innerHTML = `<div class="modal ${largura}" role="dialog" aria-modal="true"><div class="m-cab"><h3>${R.esc(titulo)}</h3><button class="btn-icone" data-x title="Fechar">${R.ic('x')}</button></div>
      <div class="m-corpo">${corpo}</div>
      <div class="m-rodape">${bts.map((b, i) => `<button class="btn ${b.cls || ''}" data-b="${i}">${R.esc(b.l)}</button>`).join('')}</div></div>`;
    R.$('#modais').appendChild(fundo);
    const m = fundo.querySelector('.modal');
    // 2.18.0: a janela sai com um movimento curto (encolhe e esmaece); com «reduzir movimento» sai logo
    const fechar = v => { if (fundo._aFechar) return; fundo._aFechar = true; document.removeEventListener('keydown', tecla); resolve(v);
      const rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (rm || !fundo.isConnected) fundo.remove(); else { fundo.classList.add('a-fechar'); setTimeout(() => fundo.remove(), 170); } };
    const tecla = e => { if (e.key === 'Escape' && fundo === R.$('#modais').lastElementChild) fechar(null); };
    document.addEventListener('keydown', tecla);
    fundo.querySelector('[data-x]').onclick = () => fechar(null);
    if (fecharFora) fundo.addEventListener('mousedown', e => { if (e.target === fundo) fechar(null); });
    fundo.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => {
      const def = bts[+b.dataset.b];
      if (def.acc) {
        b.disabled = true;
        try { const r = await def.acc(m); if (r === false) { b.disabled = false; return; } fechar(r === undefined ? true : r); }
        catch (e) { b.disabled = false; R.erro(e); }
      } else fechar(def.v === undefined ? true : def.v);
    });
    if (aoAbrir) aoAbrir(m, fechar);
    R.iconizar(m);
    const f = m.querySelector('input:not([type=hidden]):not([readonly]):not([type=file]),select,textarea'); if (f) setTimeout(() => f.focus(), 50);
  });
};
R.confirmar = (msg, titulo = 'Confirmar', cls = 'prim', rot = 'Confirmar') => R.modal({ titulo, corpo: `<p style="margin-top:0;line-height:1.5">${msg}</p>`, largura: 'estreito', botoes: [{ l: 'Cancelar', v: false }, { l: rot, cls, v: true }] });

R.baixar = function (nome, conteudo, tipo = 'application/octet-stream') {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
};

/* ---------------- Cabeçalho institucional com o Emblema da República ---------------- */
R.cabecalhoDoc = function (sub) {
  const i = R.cfg.instituicao || {};
  const linhas = [i.republica || 'REPÚBLICA DE MOÇAMBIQUE', i.provincia || 'PROVÍNCIA DE TETE', i.governo || 'GOVERNO DO DISTRITO DE MARÁVIA', i.servico || 'SERVIÇO DISTRITAL DE EDUCAÇÃO, JUVENTUDE E TECNOLOGIA', i.reparticao || 'REPARTIÇÃO DE RECURSOS HUMANOS'];
  const emb = R.cfg.semEmblema ? '' : `<img src="emblema.png" alt="Emblema da República de Moçambique" style="height:72px;width:auto;margin-bottom:4px"><br>`;
  return `<div style="text-align:center;font-family:'Times New Roman',serif;line-height:1.15;margin-bottom:18px;color:#111">
   ${emb}${i.logotipo ? `<img src="${i.logotipo}" style="height:40px;margin-bottom:4px"><br>` : ''}
   <b>${R.esc(linhas[0])}</b><br>${R.esc(linhas[1])}<br>${R.esc(linhas[2])}<br><b>${R.esc(linhas[3])}</b><br>${R.esc(linhas[4])}
   ${sub ? `<div style="margin-top:12px;font-size:15px;font-weight:bold;text-decoration:underline">${R.esc(sub)}</div>` : ''}</div>`;
};
R.cssImpressao = `body{font-family:"Segoe UI",Arial,sans-serif;font-size:11.5px;color:#111;margin:0}
 table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border:1px solid #9aa5a0;padding:4px 7px;text-align:left;vertical-align:top}
 th{background:#0d4a36;color:#fff;font-weight:600}tr:nth-child(even) td{background:#f3f7f5}
 td.num,th.num{text-align:right}h1,h2,h3{margin:10px 0 6px;color:#0d4a36}.rel-doc h2{color:#111;font-size:15px;text-transform:uppercase;margin-top:18px}.rel-doc h3{color:#111;font-size:14px}.rel-doc p,.rel-doc li{text-align:justify}.fonte{font-size:11px;font-style:italic;text-align:left!important;margin-top:2px}.leg-tab{text-align:left!important;margin:10px 0 2px}tr.total td{background:#e6efe9!important}.quebra{page-break-after:always;border:0;margin:0}table.tab-rel th{background:#0d4a36;color:#fff}.doc{font-family:"Times New Roman",serif;font-size:14.5px;line-height:1.5}
 .doc table th{background:#eef2ef;color:#111}.doc tr:nth-child(even) td{background:none}
 .assin{margin-top:50px;text-align:center}.peq{font-size:9.5px;color:#555}@page{size:A4;margin:14mm 12mm}
 .quebra{page-break-after:always}`;
R.imprimir = function (html, titulo = 'SGRH-Marávia', paisagem = false) {
  const f = R.$('#quadro-impressao');
  const doc = f.contentWindow.document;
  doc.open();
  doc.write(`<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><meta name="author" content="${R.esc(R.autorDocs())}"><title>${R.esc(titulo)}</title><style>${R.cssImpressao}${paisagem ? '@page{size:A4 landscape}' : ''}</style></head><body>${html}</body></html>`);
  doc.close();
  const imgs = Array.from(doc.images);
  Promise.all(imgs.map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; }))).then(() => setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 150));
};
R.registarAuditoria = (accao, resumo) => fetch('/api/auditoria', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SGRH-CSRF': R.csrfToken() }, body: JSON.stringify({ accao, resumo }) }).catch(() => { });
R.autorDocs = () => (R.cfg.autorDocumentos || 'Alberto Adélia Manhice');

/* Word (.docx nativo, Office Open XML) – ver js/docx.js. As imagens vão embutidas e as propriedades
   (Autor, Guardado por, Título, Assunto, Palavras-chave, Categoria, Empresa) são preenchidas. */
R.baixarWord = async function (nome, html, titulo, op = {}) {
  try {
    const blob = await R.htmlParaDocx(html, Object.assign({ titulo: titulo || nome, palavras: 'RH; SDEJT; Marávia; ' + (titulo || nome) }, op));
    R.baixar((nome.replace(/\.docx?$/i, '') + '.docx').replace(/[\\/:*?"<>|]/g, '-'), blob);
  } catch (e) { console.error(e); R.aviso('Não foi possível gerar o documento Word: ' + e.message, 'erro'); }
};

R.imagemBase64 = async function (url) {
  const b = await (await fetch(url)).blob();
  return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(b); });
};

/* 2.11 – imagens dos documentos (emblema, fotografias, logótipo) embutidas antes de gerar Word, PDF,
   impressão ou pré-visualização: assim aparecem sempre, no programa e na versão Web (também numa subpasta) */
R._imgCache = new Map();
R.imagemDados = async function (src) {
  if (!src || /^(data:|blob:)/.test(src)) return src;
  const abs = src.startsWith('/') ? src : new URL(src, document.baseURI).href;
  if (!R._imgCache.has(abs)) R._imgCache.set(abs, R.imagemBase64(abs).then(d => /^data:image\//.test(d) ? d : abs).catch(() => abs));
  return R._imgCache.get(abs);
};
R.embutirImagensDoc = async function (doc) {
  await Promise.all(Array.from(doc.querySelectorAll('img[src]')).map(async i => { const d = await R.imagemDados(i.getAttribute('src')); if (d) i.setAttribute('src', d); }));
};
R.embutirImagens = async function (html) {
  if (!/<img/i.test(html || '')) return html;
  const doc = new DOMParser().parseFromString(`<!DOCTYPE html><html><body>${html}</body></html>`, 'text/html');
  await R.embutirImagensDoc(doc);
  return doc.body.innerHTML;
};

/* Pulso para o servidor saber que a janela está aberta */
setInterval(() => { fetch('/api/pulso', { method: 'POST' }).catch(() => { }); }, 20000);
fetch('/api/pulso', { method: 'POST' }).catch(() => { });

/* 2.14.5 (auditoria E): partilha com o sistema, só quando existe; sem Internet cai para
   copiar a ligação, com confirmação acessível. NUNCA partilha dados de funcionários,
   tokens nem identificadores privados – só o texto e a ligação pública que lhe derem. */
R.partilhar = async function (titulo, texto, url) {
  const alvo = url || (location.origin.startsWith('https://') ? location.origin + location.pathname : 'https://albertoadelia.github.io/sgrh-maravia/');
  const dados = { title: String(titulo || 'SGRH-Marávia'), text: String(texto || titulo || 'SGRH-Marávia'), url: alvo };
  try {
    if (navigator.share) { await navigator.share(dados); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(alvo); R.aviso('Ligação copiada: ' + alvo, 'ok'); }
  catch (e) { R.modal({ titulo: 'Ligação para partilhar', largura: 'medio', corpo: '<p class="mudo" style="margin-top:0">Copie a ligação abaixo:</p><pre class="codigo">' + R.esc(alvo) + '</pre>', botoes: [{ l: 'Fechar', v: null }] }); }
};

/* 2.16.0 (8.6): nomes humanos das fases da transferência – nunca a chave interna («funcionarios») */
R.NOMES_COL = { utilizadores: 'Contas', funcionarios: 'Funcionários', unidades: 'Escolas e Sectores', movimentos: 'Movimentos e Actos', documentos: 'Documentos Emitidos', anexos: 'Lista de Documentos', avaliacoes: 'Avaliações', formacoes: 'Formações', relatorios: 'Relatórios', mensagens: 'Mensagens', ausencias: 'Férias, Faltas e Licenças', agenda: 'Agenda', remuneracoes: 'Remunerações', previdencia: 'Previdência Social', planificacao: 'Planificação', potencial: 'Potencial', processos: 'Processos', sugestoes: 'Sugestões', excepcoes: 'Excepções', tramitacao: 'Expediente', provavida: 'Prova de Vida' };
R.nomeFaseHumana = f => String(f || '').replace(/^(dados|a transferir|a enviar dados|a receber dados): ?([a-z]+)$/i, (m, p, c) => (/enviar/.test(p) ? 'A enviar: ' : 'A receber: ') + (R.NOMES_COL[c] || c)).replace(/^documentos: (\d+) de (\d+)$/, 'Documentos: $1 de $2');

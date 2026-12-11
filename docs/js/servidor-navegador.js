/* SGRH-Marávia 2.10 – Versão Web (Fase 5a): o «motor» do programa a correr no navegador.
 *
 * Só se activa na versão Web (window.SGRH_WEB, definido por config-web.js na pasta gerada pelo programa).
 * Atende os mesmos pedidos /api/… que o .exe atende, com as mesmas regras, e sincroniza com a mesma nuvem
 * no mesmo formato: manifesto cifrado, objectos AES-256-GCM («SGRHBAK2»), fusão a três vias por registo.
 * Os dados ficam no navegador sempre cifrados (IndexedDB) e só são decifrados depois da entrada.
 *
 * Entrada só com o utilizador e a palavra-passe: o envelope web de cada conta (ligação + chave dos dados)
 * é decifrado com a palavra-passe (PBKDF2-SHA256 310 000 + AES-GCM).
 *
 * Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  // 2.14.8: o motor activa-se em DOIS casos. (1) «config-web.js» define SGRH_WEB — site gerado pelo
  // programa; (2) mesmo SEM config-web.js, quando não há programa do computador a responder
  // (pasta publicada num alojamento, ou ficheiro aberto directamente). Assim a pasta do site publicada
  // deixa de mostrar «Não foi possível iniciar – Erro 404». No computador (EXE local ou modo rede) a
  // sonda encontra o /api/estado verdadeiro e o motor fica desligado — nada muda para o EXE.
  if (window.__sgrhWebMotor) return; window.__sgrhWebMotor = true; // nunca duas vezes (página gerada injeta o script e o index.html também o traz)
  /* 2.14.8 (revisão de 12/2026): W tem SEMPRE a versão do programa. Na Web publicada sem
     config-web.js, W.versao vinha «undefined» e a conferência do pacote (S-07) recusava o script
     da nuvem 2.14.8 com «o código da versão undefined» — o erro visto no início da sessão. */
  const W = window.SGRH_WEB || {};
  if (!W.versao) W.versao = (window.R && window.R.versao) || '2.21.0';
  /* 2.16.0 (7.1 – causa da «Sessão expirada» no computador): a sonda corria UMA vez; se o programa não
     respondesse nesse instante (ex.: a versão anterior a fechar, o computador a acordar), o motor da Web
     ligava-se DENTRO do programa e passava a responder «Sessão expirada» a abrir e a extrair documentos,
     sem nada no registo do programa. Agora: num endereço do próprio computador ou da rede local o motor
     NUNCA se liga (o site público está sempre num domínio https); noutros casos a sonda tenta 3 vezes. */
  const ENDERECO_LOCAL = /^(127\.|localhost$|\[::1\]$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname) && location.protocol !== 'file:';
  let MODO = window.SGRH_WEB ? 'web' : (ENDERECO_LOCAL ? 'local' : 'sonda'); // a «sonda» decide à primeira chamada /api
  const fetchOriginal = window.fetch.bind(window);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const MAGIC = enc.encode('SGRHBAK2');
  const PARTE_MAX = 6 << 20; // 2.15.0 (0.1): era 18 MB – em base64 passava o limite de 12 MB do script
  const COLECOES = ['agenda', 'anexos', 'ausencias', 'avaliacoes', 'documentos', 'excepcoes', 'formacoes', 'funcionarios', 'mensagens', 'movimentos', 'planificacao', 'potencial', 'previdencia', 'processos', 'provasVida', 'quadro', 'relatorios', 'remuneracoes', 'requisicoes', 'sugestoes', 'unidades', 'utilizadores'];
  const PREFIXO = { funcionarios: 'F', unidades: 'U', movimentos: 'M', ausencias: 'A', avaliacoes: 'AV', formacoes: 'FO', requisicoes: 'RQ', quadro: 'Q', documentos: 'D', anexos: 'AX', potencial: 'P', agenda: 'AG', utilizadores: 'UT', planificacao: 'PL', processos: 'PR', excepcoes: 'EX', sugestoes: 'SG', relatorios: 'RL', previdencia: 'PV', provasVida: 'VD', mensagens: 'MS', remuneracoes: 'RM' };
  const NAO_WEB = []; // 2.12 – as mensagens privadas também na Web (continuam cifradas por pessoa)
  const OBRIG = { funcionarios: ['nome'], unidades: ['nome'], movimentos: ['funcionarioId', 'tipo', 'data'], ausencias: ['funcionarioId', 'tipo', 'inicio'], avaliacoes: ['funcionarioId', 'ano'], formacoes: ['funcionarioId', 'titulo'], requisicoes: ['funcionarioId', 'requisitante', 'dataSaida'], agenda: ['titulo', 'data'], processos: ['especie', 'dataEntrada'], sugestoes: ['titulo', 'descricao'], relatorios: ['titulo', 'de', 'ate'], previdencia: ['funcionarioId', 'tipo'], provasVida: ['funcionarioId', 'ano', 'mes'], remuneracoes: ['funcionarioId', 'mes'], utilizadores: ['utilizador', 'perfil'] };
  const SENSIVEIS = ['bi', 'biEmissao', 'biValidade', 'biLocal', 'nuit', 'nib', 'banco', 'telefone', 'telefone2', 'email', 'endereco', 'contactoEmergencia', 'nomePai', 'nomeMae', 'estadoCivil', 'observacoes', 'folhaSalario'];
  const SAUDE = ['Licença por doença', 'Junta de saúde'];
  const RESERVADAS = { 'Previdência social': 'previdencia', 'Saúde (confidencial)': 'confidencial', 'Recibo de salário': 'remuneracoes' };

  /* ---------------- utilitários ---------------- */
  const agora = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const aleat = n => hex(crypto.getRandomValues(new Uint8Array(n)));
  const novoID = pfx => { const d = new Date(), p = n => String(n).padStart(2, '0'); return pfx + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + aleat(4); };
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  // 2.15.0 (Fase 0.3): «Failed to execute 'atob'… not correctly encoded» – uma parte da nuvem veio
  // incompleta ou com outra coisa (ex.: uma mensagem de erro do Google). Agora diz o que fazer.
  const deB64 = s => {
    let t;
    try { t = atob(String(s == null ? '' : s).replace(/\s+/g, '')); }
    catch (e) { const er = new Error('Há um ficheiro incompleto ou danificado na nuvem. No computador do Administrador, abra o SGRH-Marávia e faça «Sincronizar Agora» para o voltar a enviar.'); er.incompleto = true; throw er; }
    const u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u;
  };
  const juntar = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; a.forEach(x => { o.set(x, i); i += x.length; }); return o; };
  const sha256hex = async u8 => hex(await crypto.subtle.digest('SHA-256', u8));
  const hmacHex = async (seg, texto) => { const k = await crypto.subtle.importKey('raw', enc.encode(seg), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(texto))); };
  const pbkdf2 = async (senha, sal, iter) => { const k = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, k, 256)); };
  const aesAbrir = async (chave, nonce, ct, aad) => new Uint8Array(await crypto.subtle.decrypt(Object.assign({ name: 'AES-GCM', iv: nonce }, aad ? { additionalData: aad } : {}), await crypto.subtle.importKey('raw', chave, 'AES-GCM', false, ['decrypt']), ct));
  const aesFechar = async (chave, nonce, claro, aad) => new Uint8Array(await crypto.subtle.encrypt(Object.assign({ name: 'AES-GCM', iv: nonce }, aad ? { additionalData: aad } : {}), await crypto.subtle.importKey('raw', chave, 'AES-GCM', false, ['encrypt']), claro));
  const cifrar = async (chave, claro) => { const n = crypto.getRandomValues(new Uint8Array(12)); return juntar(MAGIC, n, await aesFechar(chave, n, claro, MAGIC)); };
  const decifrar = async (chave, dados) => { for (let i = 0; i < 8; i++) if (dados[i] !== MAGIC[i]) throw new Error('não é um objecto cifrado do SGRH'); return aesAbrir(chave, dados.subarray(8, 20), dados.subarray(20), MAGIC); };

  /* JSON igual ao do programa (Go): chaves ordenadas e «<», «>», «&» escapados – para os mesmos resumos SHA-256 */
  const escStr = s => '"' + s.replace(/[\u0000-\u001f"\\<>&\u2028\u2029]/g, c => ({ '"': '\\"', '\\': '\\\\', '\n': '\\n', '\r': '\\r', '\t': '\\t' })[c] || '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '"';
  const goJSON = v => {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return escStr(v);
    if (typeof v === 'number') return isFinite(v) ? String(v) : 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (Array.isArray(v)) return '[' + v.map(goJSON).join(',') + ']';
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => escStr(k) + ':' + goJSON(v[k])).join(',') + '}';
  };
  const serializar = m => '[' + Object.keys(m).sort().map(k => goJSON(m[k])).join(',') + ']';
  const paraMapa = arr => { const m = {}; (arr || []).forEach(d => { if (d && d.id != null) m[String(d.id)] = d; }); return m; };

  /* 2.14.1 (pedido 1) – catálogo da Biblioteca igual ao do programa (handlers.go › catalogoBiblioteca).
     Passou para o nível do módulo: estava dentro do bloco de sincronização e o pedido /api/biblioteca
     não o alcançava («catalogoBibWeb is not defined»). */
  /* 2.20.0 (5.5): no Windows os nomes não distinguem maiúsculas e os acentos podem vir decompostos (NFD);
     o catálogo e a nuvem podem diferir nisso. Procura-se primeiro o nome exacto e depois o equivalente. */
  const normChave = k => String(k || '').normalize('NFC').toLowerCase().split(String.fromCharCode(92)).join('/');
  const entradaFlex = (ent, k) => {
    if (!ent || !k) return null;
    const e = ent[k]; if (e && !e.apagado) return e;
    const n = normChave(k);
    for (const x of Object.keys(ent)) if (!ent[x].apagado && normChave(x) === n) return ent[x];
    return e || null;
  };
  const catalogoBibWeb = (cat, arr, ent) => {
    const presente = rel => { const e = rel && entradaFlex(ent, 'biblioteca/' + rel); return !!(e && !e.apagado); };
    const extra = {}, sub = {}, apagados = new Set();
    arr.forEach(d => {
      if (d.apagado) apagados.add(String(d.apagado).toLowerCase()); if (d.reposto) apagados.delete(String(d.reposto).toLowerCase());
      if (d.substitui) { const m = Object.assign({}, sub[d.substitui] || {}); Object.entries(d).forEach(([k, v]) => { if (!(typeof v === 'string' && v === '')) m[k] = v; }); sub[d.substitui] = m; if (d.ficheiro) extra[d.ficheiro] = m; return; }
      if (d.ficheiro) extra[d.ficheiro] = d;
    });
    const aplicar = (d, o) => ['titulo', 'categoria', 'estado', 'nota', 'actualizadoPor', 'actualizadoEm'].forEach(k => { if (typeof o[k] === 'string' && o[k]) d[k] = o[k]; });
    const conhecidos = new Set(); const out = [];
    cat.forEach(d0 => {
      const f = String(d0.ficheiro || ''); if (f && apagados.has(f.toLowerCase())) { conhecidos.add(f.toLowerCase()); return; }
      const d = Object.assign({}, d0); conhecidos.add(f.toLowerCase()); const chave = f || 'ref:' + d.titulo;
      d.original = chave; d.existe = presente(f);
      const o = sub[chave]; if (o) { aplicar(d, o); if (o.ficheiro) { conhecidos.add(String(o.ficheiro).toLowerCase()); d.ficheiro = o.ficheiro; d.existe = presente(o.ficheiro); d.substituido = true; } }
      out.push(d);
    });
    Object.keys(ent).filter(k => k.startsWith('biblioteca/') && !ent[k].apagado).map(k => k.slice(11)).forEach(rel => {
      const nome = rel.split('/').pop();
      if (conhecidos.has(rel.toLowerCase()) || /\.json$/i.test(rel) || apagados.has(rel.toLowerCase()) || /^(\.|~\$)|\.tmp$/i.test(nome) || nome === 'Thumbs.db' || nome === 'desktop.ini') return;
      const o = sub[rel]; if (o && o.ficheiro && o.ficheiro !== rel) return;
      const c = Object.assign({}, extra[rel] || { titulo: nome.replace(/\.[^.]+$/, ''), categoria: 'Outros documentos', estado: 'Sem classificação', nota: '' });
      c.ficheiro = rel; if (o) aplicar(c, o); c.existe = true; c.adicionado = true; c.original = rel; out.push(c);
    });
    return out;
  };

  /* ---------------- armazenamento local (IndexedDB, sempre cifrado) ---------------- */
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((ok, mal) => { const r = indexedDB.open('sgrh-web', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }));
  const idbGet = async k => { const d = await db(); return new Promise((ok, mal) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }); };
  const idbSet = async (k, v) => { const d = await db(); return new Promise((ok, mal) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => mal(t.error); }); };
  const idbDel = async k => { const d = await db(); return new Promise(ok => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => ok(); t.onerror = () => ok(); }); };

  /* ---------------- estado ---------------- */
  // 2.14.5 (S-01): cs = credencial própria da conta; kp/ci = chave dos pedidos e código da instituição (só Administradores); kr = chaves dos acessos
  const S = { man: null, sess: null, lig: null, chave: null, cs: '', kp: null, ci: '', ns: '', cols: {}, base: {}, cfg: {}, est: null, aud: [], conflitos: [], carregado: false, sync: { activa: false, fase: '', pct: 0 } };
  const disp = (() => { let d = localStorage.getItem('sgrh-web-disp'); if (!d) { d = 'W' + aleat(6); localStorage.setItem('sgrh-web-disp', d); } return d; })();
  const kNS = k => S.ns + ':' + k;
  const guardarCifrado = async (k, obj) => idbSet(kNS(k), await cifrar(S.chave, enc.encode(JSON.stringify(obj))));
  const lerCifrado = async k => { const v = await idbGet(kNS(k)); if (!v) return null; return JSON.parse(dec.decode(await decifrar(S.chave, new Uint8Array(v)))); };
  /* 2.14.3 (54): chaves reservadas do envelope («kr») – só as colecções a que a conta tem acesso.
     Uma colecção reservada sem chave própria não é lida nem escrita: sem a chave, nem o navegador
     nem a API conseguem abrir os dados (GCM). */
  /* 2.16.1 – CAUSA do «Há um ficheiro incompleto ou danificado na nuvem» na Web: as chaves reservadas
     (S.kr) já ficam em bytes quando a sessão abre, mas eram descodificadas de novo como texto base64.
     O atob falhava em qualquer colecção reservada (Remunerações, Previdência) – sempre para o
     Administrador máximo, que tem todas as chaves – e a sincronização parava com essa mensagem. */
  const chaveBytes = v => v instanceof Uint8Array ? v : (Array.isArray(v) ? new Uint8Array(v) : deB64(v));
  const chaveReservadaWeb = ent => {
    if (ent && typeof ent.cif === 'string' && ent.cif.startsWith('res:')) {
      const nome = ent.cif.slice(4);
      return S.kr && S.kr[nome] ? chaveBytes(S.kr[nome]) : null;
    }
    return S.chave;
  };
  const persistir = col => guardarCifrado('col:' + col, Object.values(S.cols[col] || {}));
  const persistirBase = col => guardarCifrado('base:' + col, Object.values(S.base[col] || {}));
  const persistirEst = () => idbSet(kNS('est'), S.est);

  /* ---------------- nuvem ---------------- */
  // 2.14.9: versões do script aceites por esta versão Web (a própria e as compatíveis declaradas no núcleo)
  const scriptCompativel = v => { v = String(v || ''); if (!v || v === W.versao) return true; return !!(window.R && R.scriptCompativel && R.scriptCompativel(v)); }; // 2.15.0: qualquer script a partir do protocolo mínimo
  // 2.14.9: uma falha de rede com o aparelho LIGADO à Internet não é «Sem Internet» – é o serviço
  // da nuvem que não respondeu. Antes, o aviso «Sem Internet» ficava preso: só se apagava quando um
  // pedido corria bem, e um erro de outra natureza (ex.: versão) nunca o desfazia.
  const registarFalhaNuvem = e => {
    const rede = /fetch|rede|Internet|Failed|não respondeu/i.test((e && e.message) || '');
    if (rede && !navigator.onLine) { S.semInternet = true; return; }
    S.semInternet = false;
    S.est.ultimaTentativa = agora();
    S.est.ultimoErro = rede ? 'O serviço da nuvem (Google Apps Script) não respondeu. Confirme que a implementação do script está activa (Implementar › Gerir implementações) e com acesso «Qualquer pessoa»; o programa volta a tentar sozinho.' : String((e && e.message) || e);
  };
  const nuvemRespondeu = () => { S.semInternet = false; if (S.est && S.est.ultimoErro && !syncEmCurso) S.est.ultimoErro = ''; };
  // 2.16.1: no máximo 3 pedidos ao script ao mesmo tempo. Com a pré-visualização, a extracção e a
  // sincronização em simultâneo, o Apps Script recusava execuções a mais com uma página sem CORS, que o
  // navegador mostra como «Failed to fetch».
  let emCursoNuvem = 0; const filaNuvem = [];
  const pedidoNuvem = async (corpo) => {
    if (emCursoNuvem >= 3) await new Promise(ok => filaNuvem.push(ok));
    emCursoNuvem++;
    try { return await pedidoNuvemDirecto(corpo); }
    finally { emCursoNuvem--; const prox = filaNuvem.shift(); if (prox) prox(); }
  };
  const pedidoNuvemDirecto = async (corpo) => {
    const ts = String(Math.floor(Date.now() / 1000));
    corpo.ts = ts; corpo.pasta = S.lig.p; corpo.sistema = 'SGRH-Maravia'; corpo.versaoSistema = W.versao + '-web';
    // 2.14.5 (S-01): os pedidos da Web são assinados com a CREDENCIAL PRÓPRIA da conta (cs do
    // envelope), nunca com o segredo partilhado; a credencial vai no pedido para o script a
    // confirmar na tabela «contas-web-v1» e saber quem pergunta (perfil e acessos)
    corpo.cs = S.cs || '';
    corpo.assinatura = await hmacHex(S.cs || '', [corpo.accao || '', corpo.nome || '', corpo.sha || '', ts].join('|'));
    const campo = k => corpo[k] == null ? '' : String(corpo[k]);
    let ultimo;
    for (let t = 0; t < 4; t++) {
      if (t) await new Promise(r => setTimeout(r, t * t * 2500 + Math.random() * 800));
      // 2.11 – assinatura canónica (v2) com número único por tentativa
      corpo.nonce = aleat(12);
      corpo.assinatura2 = await hmacHex(S.cs || '', ['2', campo('accao'), campo('nome'), campo('sha'), campo('ts'), campo('pasta'), campo('revisaoBase'), campo('nonce')].join('|'));
      let r; try { r = await fetchOriginal(S.lig.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), redirect: 'follow' }); }
      catch (e) { ultimo = new Error('Sem ligação à Internet (ou o serviço da nuvem não respondeu).'); continue; }
      const txt = await r.text(); let o;
      try { o = JSON.parse(txt); } catch (e) { ultimo = new Error('O serviço da nuvem está ocupado ou atingiu o limite diário; o programa tenta de novo.'); continue; }
      // 2.14.5 (S-07): pacote coerente – o script declara a versão em TODAS as respostas; se for
      // outra, a Web explica o passo a dar e não tenta mais nada contra esta nuvem
      // 2.14.9: a versão vista fica registada (Coerência do Pacote deixou de dizer «sem resposta» na Web)
      // e a conferência aceita as versões do script COMPATÍVEIS com esta (R.versoesScriptCompativeis):
      // uma versão nova do programa que não muda o script já não obriga a colar o script outra vez.
      if (o.versao) { S.protocoloScript = String(o.versao); S.versaoScript = String(o.versaoCodigo || o.versao); }
      if (o.versao && !scriptCompativel(o.versao)) {
        const e = new Error('O script da nuvem é de outra versão (' + o.versao + ') – peça ao Administrador para o actualizar com o código da versão ' + W.versao + ' (Sincronização › Código do Script › Copiar Código).');
        e.versaoIncompativel = true; throw e;
      }
      if (!o.ok) { const e = new Error('Pedido recusado pela nuvem: ' + String(o.erro || '').replace(/https?:\/\/\S+/g, '[…]')); e.recusado = true; throw e; }
      return o;
    }
    throw ultimo;
  };
  const obterObjecto = async (nome, partes, chave) => {
    const pedacos = [];
    for (let i = 0; i < Math.max(1, partes || 1); i++) {
      const n = partes > 1 ? `${nome}.${i}` : nome;
      const o = await pedidoNuvem({ accao: 'obter', nome: n });
      if (!o.conteudo) throw new Error('objecto inexistente na nuvem');
      pedacos.push(deB64(o.conteudo));
    }
    return decifrar(chave || S.chave, juntar(...pedacos));
  };
  const guardarObjecto = async (nome, claro) => {
    const cif = await cifrar(S.chave, claro), partes = Math.max(1, Math.ceil(cif.length / PARTE_MAX));
    for (let i = 0; i < partes; i++) {
      const p = cif.subarray(i * PARTE_MAX, Math.min(cif.length, (i + 1) * PARTE_MAX));
      await pedidoNuvem({ accao: 'guardar', nome: partes > 1 ? `${nome}.${i}` : nome, sha: await sha256hex(p), conteudo: b64(p) });
    }
    return partes;
  };
  /* 2.21.0 (Fase 1): auto-reparação da nuvem (igual ao programa, avarias.go). Um objecto em falta ou
     danificado já não pára a sincronização: fica por receber, vai para a lista partilhada «avarias-v1»
     (cifrada com a chave geral) e quem tem exactamente esse conteúdo reenvia-o num objecto novo. */
  const OBJ_AVARIAS = 'avarias-v1';
  const objDanificado = e => /inexistente|authentication|OperationError|operation-specific|danificad|incompleto|truncad|não é uma cópia/i.test(String((e && (e.name + ' ' + e.message)) || ''));
  const lerAvarias = async () => {
    try { const o = await pedidoNuvem({ accao: 'obter', nome: OBJ_AVARIAS }); if (!o.conteudo) return {}; const l = JSON.parse(dec.decode(await decifrar(S.chave, deB64(o.conteudo)))) || []; const m = {}; l.forEach(a => { if (a && a.k && a.sha) m[a.k + '|' + a.sha] = a; }); return m; }
    catch (e) { return {}; }
  };
  const actualizarAvarias = async (novas, resolvidas, man) => {
    if (!novas.length && !resolvidas.length) return;
    try {
      const m = await lerAvarias();
      novas.forEach(a => { m[a.k + '|' + a.sha] = a; }); resolvidas.forEach(k => { delete m[k]; });
      Object.keys(m).forEach(k => { const a = m[k], e = man.entradas[a.k]; if (!e || e.apagado || e.sha !== a.sha) delete m[k]; });
      await guardarObjecto(OBJ_AVARIAS, enc.encode(JSON.stringify(Object.values(m).slice(0, 500))));
    } catch (e) { /* a lista de avarias nunca impede a sincronização (ex.: perfil Consulta não grava) */ }
  };
  const nomeHumano = k => k.startsWith('dados/') ? k.slice(6).replace(/\.json$/, '') : k === 'configuracao.json' ? 'Configuração geral' : k;
  const obterManifesto = async () => {
    const o = await pedidoNuvem({ accao: 'manifesto' });
    const m = { esquema: 1, sistema: 'SGRH-Maravia', revisao: 0, data: '', entradas: {} };
    if (!o.conteudo) return [m, +o.revisao || 0];
    const c = JSON.parse(dec.decode(await decifrar(S.chave, deB64(o.conteudo))));
    c.entradas = c.entradas || {};
    return [c, +o.revisao || 0];
  };
  const guardarManifesto = async (m, rev) => {
    m.data = agora();
    const cif = await cifrar(S.chave, enc.encode(goJSON(m)));
    const o = await pedidoNuvem({ accao: 'manifesto_guardar', nome: 'manifesto', sha: await sha256hex(cif), conteudo: b64(cif), revisaoBase: rev });
    return +o.revisao;
  };

  /* fusão a três vias, igual à do programa */
  const quando = d => d ? (d.actualizadoEm || d.criadoEm || '') : '';
  const VOLATEIS = new Set(['revGravacao', 'actualizadoEm', 'actualizadoPor', 'ultimoAcesso', 'visto', 'ultimaEntrada', 'lidas']);
  const fundirCampos = (b, l, r, remMaisRecente) => {
    const out = {}; let choque = false; const NADA = '\u0000';
    new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)]).forEach(k => {
      const cb = k in b ? goJSON(b[k]) : NADA, cl = k in l ? goJSON(l[k]) : NADA, cr = k in r ? goJSON(r[k]) : NADA;
      let v, tem;
      if (cl === cr) [v, tem] = [l[k], k in l];
      else if (cl === cb) [v, tem] = [r[k], k in r];
      else if (cr === cb) [v, tem] = [l[k], k in l];
      else {
        const eo = x => x && typeof x === 'object' && !Array.isArray(x);
        if (eo(l[k]) && eo(r[k])) { const [sub, ch] = fundirCampos(eo(b[k]) ? b[k] : {}, l[k], r[k], remMaisRecente); [v, tem] = [sub, true]; choque = choque || ch; }
        else { if (!VOLATEIS.has(k)) choque = true; [v, tem] = remMaisRecente ? [r[k], k in r] : [l[k], k in l]; }
      }
      if (tem) out[k] = v;
    });
    return [out, choque];
  };
  const fundir = (col, base, local, remoto) => {
    const res = {}, cf = [], ids = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remoto)]);
    ids.forEach(id => {
      const b = base[id], l = local[id], r = remoto[id];
      const cb = b ? goJSON(b) : '', cl = l ? goJSON(l) : '', cr = r ? goJSON(r) : '';
      if (cl === cr) { if (l) res[id] = l; }
      else if (cl === cb) { if (r) res[id] = r; }
      else if (cr === cb) { if (l) res[id] = l; }
      else if (b && l && r) { // 2.12 – mudou dos dois lados: fundir campo a campo (igual ao programa)
        const rec = quando(r) > quando(l); const [m, choque] = fundirCampos(b, l, r, rec);
        res[id] = m;
        if (choque) cf.push({ id: novoID('CF'), colecao: col, registo: id, data: agora(), escolhida: (rec ? 'nuvem' : 'local') + ' (campos fundidos)', motivo: 'o mesmo campo alterado nos dois computadores', local: l, remota: r });
      }
      else {
        let esc = l, outra = r, qual = 'local';
        if (!l || (r && quando(r) > quando(l))) { esc = r; outra = l; qual = 'nuvem'; }
        if (!esc) { esc = outra; outra = null; qual = qual === 'local' ? 'nuvem' : 'local'; }
        res[id] = esc;
        if (col !== 'utilizadores' || (l && r)) cf.push({ id: novoID('CF'), colecao: col, registo: id, data: agora(), escolhida: qual, motivo: (!l || !r) ? 'eliminado num computador e alterado noutro' : 'alterado nos dois computadores', local: l || null, remota: r || null });
      }
    });
    return [res, cf];
  };

  /* configuração: fusão a três vias por chave (igual à do programa) */
  const vazioCfg = v => v == null || v === '' || (Array.isArray(v) ? !v.length : (typeof v === 'object' && !Object.keys(v).length));
  const fundirConfig = (base, local, rem) => {
    const out = {}, ks = new Set([...Object.keys(base || {}), ...Object.keys(local), ...Object.keys(rem)]);
    ks.forEach(k => {
      const lv = local[k], rv = rem[k], cl = goJSON(lv === undefined ? null : lv), cr = goJSON(rv === undefined ? null : rv);
      let e;
      if (cl === cr) e = lv;
      else if (!base) e = (k in rem && !vazioCfg(rv)) ? rv : lv;
      else { const cb = goJSON(base[k] === undefined ? null : base[k]); e = cl === cb ? rv : cr === cb ? lv : (vazioCfg(lv) && !vazioCfg(rv)) ? rv : lv; }
      if (e !== undefined && e !== null) out[k] = e;
    });
    return out;
  };
  const colecoesDaSessao = () => COLECOES.filter(c => !NAO_WEB.includes(c) && (c !== 'previdencia' || temAcesso('previdencia') || temAcesso('confidencial')) && (c !== 'remuneracoes' || temAcesso('remuneracoes')));
  /* 2.14.3 (54): colecções com chave própria na nuvem */
  const colecaoReservadaWeb = col => col === 'remuneracoes' || col === 'previdencia' ? col : null;
  let syncEmCurso = null;
  const sincronizar = (motivo, aoProgresso) => syncEmCurso || (syncEmCurso = (async () => {
    S.sync = { activa: true, fase: 'a ligar', pct: 2, inicio: agora() };
    const prog = (fase, pct) => { S.sync.fase = fase; S.sync.pct = pct; aoProgresso && aoProgresso(fase, pct); };
    const resumo = { enviados: 0, recebidos: 0, colecoes: 0, conflitos: 0, motivo };
    try {
      // 2.14.1 (pedido 2): até 5 tentativas com espera crescente e aleatória. Os erros passageiros
      // (revisão desactualizada, rede, 5xx, execuções simultâneas) repetem-se sozinhos e nunca
      // chegam ao utilizador; o detalhe técnico fica na página Sincronização.
      for (let tent = 0; tent < 5; tent++) {
        if (tent) await new Promise(r => setTimeout(r, tent * 3000 + Math.round(Math.random() * 2000)));
        prog('a ler o estado remoto', 4);
        const [man, rev] = await obterManifesto();
        S.man = man; S.est.revisaoVista = rev;
        let mudou = false;
        const avs = await lerAvarias(), falhas = [], resolvidas = [];
        const falhou = (k, ent, e) => { falhas.push({ k, sha: ent.sha, obj: ent.obj, disp, quando: agora(), erro: /inexistente/.test(e.message) ? 'objecto em falta na nuvem' : 'objecto danificado ou cifrado com outra chave' }); };
        const cols = colecoesDaSessao();
        for (let i = 0; i < cols.length; i++) {
          const col = cols[i], k = 'dados/' + col + '.json';
          prog('dados: ' + col, 6 + Math.round(80 * i / cols.length));
          const local = S.cols[col] || {}, base = S.base[col] || {};
          const localSha = await sha256hex(enc.encode(serializar(local))), baseSha = await sha256hex(enc.encode(serializar(base)));
          const ent = man.entradas[k];
          if (ent && ent.sha === localSha) {
            if (baseSha !== localSha) { S.base[col] = structuredClone(local); await persistirBase(col); }
            // 2.21.0: outro aparelho não abriu este objecto e este navegador tem exactamente o mesmo conteúdo – reenvia num objecto novo
            if (avs[k + '|' + ent.sha] && Object.keys(local).length) {
              const sub = colecaoReservadaWeb(col), kCol = sub ? (S.kr && S.kr[sub] ? chaveBytes(S.kr[sub]) : null) : S.chave;
              if (kCol) {
                try {
                  const claro = enc.encode(serializar(local)), obj = aleat(16), cif = await cifrar(kCol, claro), partes = Math.max(1, Math.ceil(cif.length / PARTE_MAX));
                  for (let pi = 0; pi < partes; pi++) { const pedaco = cif.subarray(pi * PARTE_MAX, (pi + 1) * PARTE_MAX); await pedidoNuvem({ accao: 'guardar', nome: partes > 1 ? `${obj}.${pi}` : obj, sha: await sha256hex(pedaco), conteudo: b64(pedaco) }); }
                  man.entradas[k] = Object.assign({ sha: ent.sha, obj, partes, tam: claro.length, mod: agora(), disp }, sub ? { cif: 'res:' + sub } : { cif: 'ger' });
                  resolvidas.push(k + '|' + ent.sha); mudou = true;
                } catch (e) { if (!e.recusado) throw e; }
              }
            }
            continue;
          }
          let remoto = base;
          if (ent && !ent.apagado && ent.sha !== baseSha) {
            const kRes = chaveReservadaWeb(ent);
            if (!kRes) { // 2.14.3 (54): sem a chave do acesso, os dados reservados não são pedidos nem obtidos
              remoto = base;
            } else {
              // 2.21.0 (Fase 1): um objecto em falta/danificado já não pára tudo – fica por receber e vai para a lista partilhada
              let txt = null;
              try { txt = dec.decode(await obterObjecto(ent.obj, ent.partes, kRes)); }
              catch (e) { if (!objDanificado(e)) throw e; falhou(k, ent, e); continue; }
              remoto = paraMapa(JSON.parse(txt)); resumo.recebidos++;
            }
          }
          if (!ent && !Object.keys(base).length && !Object.keys(local).length) continue;
          const [fundido, cf] = fundir(col, base, local, remoto);
          const claroTxt = serializar(fundido);
          if (claroTxt !== serializar(local)) { S.cols[col] = structuredClone(fundido); await persistir(col); }
          if (cf.length) { S.conflitos.push(...cf); await guardarCifrado('conflitos', S.conflitos.slice(-500)); resumo.conflitos += cf.length; }
          const claro = enc.encode(claroTxt), novoSha = await sha256hex(claro);
          if (!ent || ent.sha !== novoSha) {
            prog('a enviar: ' + col, 6 + Math.round(80 * i / cols.length));
            // 2.14.3 (54): as colecções reservadas sobem com a chave do próprio acesso e a marca «res:»; sem a chave, não sobem (não se pode regravar o que não se consegue ler)
            const sub = colecaoReservadaWeb(col);
            const kCol = sub ? (S.kr && S.kr[sub] ? chaveBytes(S.kr[sub]) : null) : S.chave;
            if (sub && !kCol) { resumo.colecoes++; S.base[col] = structuredClone(fundido); await persistirBase(col); continue; }
            const obj = aleat(16); // 2.21.0: cada envio num objecto novo (cópia-na-escrita) – nunca reescrever o que outros podem estar a ler
            const cif = await cifrar(kCol, claro), partes = Math.max(1, Math.ceil(cif.length / PARTE_MAX));
            for (let pi = 0; pi < partes; pi++) { const pedaco = cif.subarray(pi * PARTE_MAX, (pi + 1) * PARTE_MAX); await pedidoNuvem({ accao: 'guardar', nome: partes > 1 ? `${obj}.${pi}` : obj, sha: await sha256hex(pedaco), conteudo: b64(pedaco) }); }
            // 2.14.5 (R-01): os envios não reservados levam a marca «ger» (cifrados com a chave geral)
            man.entradas[k] = Object.assign({ sha: novoSha, obj, partes, tam: claro.length, mod: agora(), disp }, sub ? { cif: 'res:' + sub } : { cif: 'ger' });
            mudou = true; resumo.enviados++;
          }
          S.base[col] = structuredClone(fundido); await persistirBase(col);
          resumo.colecoes++;
        }
        // configuração geral (sem a ligação, que é de cada computador)
        prog('configuração', 88);
        {
          const k = 'configuracao.json', cfg = Object.assign({}, S.cfg); delete cfg.integracao;
          const claro = enc.encode(goJSON(cfg)), ls = await sha256hex(claro), bs = S.est.base[k], ent = man.entradas[k];
          const enviar = async d => { const cl = enc.encode(goJSON(d)), obj = aleat(16), partes = await guardarObjecto(obj, cl), sh = await sha256hex(cl); man.entradas[k] = { sha: sh, obj, partes, tam: cl.length, mod: agora(), disp, cif: 'ger' }; S.est.base[k] = sh; mudou = true; resumo.enviados++; };
          const aplicar = async d => { const integ = S.cfg.integracao; S.cfg = Object.assign({}, d); if (integ) S.cfg.integracao = integ; await guardarCifrado('cfg', S.cfg); };
          if (ent && !ent.apagado && ent.sha === ls) { S.est.base[k] = ls; await guardarCifrado('base-cfg', cfg); }
          else if (!ent || ent.apagado) { if (Object.keys(cfg).length) { await enviar(cfg); await guardarCifrado('base-cfg', cfg); } }
          else {
            let remTxt = null;
            try { remTxt = dec.decode(await obterObjecto(ent.obj, ent.partes)); } catch (e) { if (!objDanificado(e)) throw e; falhou(k, ent, e); }
            const rem = remTxt ? JSON.parse(remTxt) : null;
            if (!rem) { /* 2.21.0: configuração por receber – fica a deste aparelho */ }
            else if ((delete rem.integracao, resumo.recebidos++, ls === bs)) { await aplicar(rem); S.est.base[k] = ent.sha; await guardarCifrado('base-cfg', rem); }
            else {
              const base = await lerCifrado('base-cfg').catch(() => null);
              const f = fundirConfig(base, cfg, rem); await aplicar(f);
              if (await sha256hex(enc.encode(goJSON(f))) !== ent.sha) await enviar(f); else S.est.base[k] = ent.sha;
              await guardarCifrado('base-cfg', f);
            }
          }
        }
        // registo de actividades deste navegador (só envio)
        if (S.aud.length) {
          const k = 'auditoria/' + disp + '.jsonl', b = enc.encode(S.aud.map(x => goJSON(x)).join('\n') + '\n'), s = await sha256hex(b);
          if (!man.entradas[k] || man.entradas[k].sha !== s) { const obj = aleat(16); const partes = await guardarObjecto(obj, b); man.entradas[k] = { sha: s, obj, partes, tam: b.length, mod: agora(), disp, cif: 'ger' }; mudou = true; }
        }
        // 2.14 – H2: o catálogo da Biblioteca (catalogoBibWeb) passou para o nível do módulo
        // (pedido 1 – «catalogoBibWeb is not defined» no /api/biblioteca).
  // 2.14 – C2: texto reconhecido (OCR) guardado junto do anexo
  const textoAnexoWeb = async (id, corpo) => {
    if (!podeEscrever('anexos')) return ERR(403, 'O seu perfil não permite alterar anexos.');
    const a = (S.cols.anexos || {})[id]; if (!a || !docVisivel('anexos', a)) return ERR(404, 'Anexo não encontrado.');
    const t = agora(); S.cols.anexos[id] = Object.assign({}, a, { textoOCR: String(corpo.texto || '').trim().slice(0, 30000), tipoDetectado: String(corpo.tipo || '').slice(0, 80), ocrEm: t, actualizadoEm: t });
    await persistir('anexos'); alterou(); return R200({ ok: true, ocrEm: t });
  };
  // 2.14 – B8: reciclagem comum (envia a deste navegador; recebe a dos outros aparelhos)
        try {
          const lim = R.dataISODeslocada(-30);
          const meus = ((await lerCifrado('reciclagem').catch(() => null)) || []).filter(x => String(x.data) >= lim && x.colecao !== 'utilizadores');
          if (meus.length) {
            const k = 'reciclagem/' + disp + '.jsonl', b = enc.encode(meus.map(x => goJSON(x)).join('\n') + '\n'), sh = await sha256hex(b);
            if (!man.entradas[k] || man.entradas[k].sha !== sh) { const obj = aleat(16); const partes = await guardarObjecto(obj, b); man.entradas[k] = { sha: sh, obj, partes, tam: b.length, mod: agora(), disp, cif: 'ger' }; mudou = true; }
          }
          const rem = (await lerCifrado('recic-remota').catch(() => null)) || {}; let mudouRem = false;
          for (const [k, e] of Object.entries(man.entradas)) {
            if (!k.startsWith('reciclagem/') || e.apagado || k === 'reciclagem/' + disp + '.jsonl' || (rem[k] && rem[k].sha === e.sha)) continue;
            const txt = dec.decode(await obterObjecto(e.obj, e.partes)); rem[k] = { sha: e.sha, linhas: txt.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (x) { return null; } }).filter(Boolean) }; mudouRem = true;
          }
          if (mudouRem) await guardarCifrado('recic-remota', rem);
        } catch (e) { /* a reciclagem não impede a sincronização */ }
        // 2.13 – anexos enviados nesta versão Web: o ficheiro já está na nuvem; falta só a entrada no manifesto
        const pendF = (await lerCifrado('pend-fich').catch(() => null)) || [];
        pendF.forEach(pf => { const e = man.entradas[pf.k]; if (!e || e.sha !== pf.sha) { man.entradas[pf.k] = { sha: pf.sha, obj: pf.obj, partes: pf.partes, tam: pf.tam, mod: pf.mod, disp, cif: 'ger' }; mudou = true; } });
        if (mudou || rev === 0) {
          prog('a confirmar', 96);
          man.esquema = 1; man.sistema = 'SGRH-Maravia';
          try { S.est.revisao = await guardarManifesto(man, rev); }
          catch (e) { if (/revisão/.test(e.message) && tent < 4) continue; throw e; }
        } else S.est.revisao = rev;
        S.est.ultimaSync = agora(); S.est.ultimoErro = '';
        S.est.porReceber = [...new Set(falhas.map(a => nomeHumano(a.k)))]; // 2.21.0
        if (S.est.porReceber.length) resumo.porReceber = S.est.porReceber;
        await persistirEst();
        if (falhas.length || resolvidas.length || Object.keys(avs).length) actualizarAvarias(falhas, resolvidas, man).catch(() => { });
        if (pendF.length) { const resto = ((await lerCifrado('pend-fich').catch(() => null)) || []).filter(x => !pendF.some(y => y.k === x.k && y.sha === x.sha)); await guardarCifrado('pend-fich', resto); }
        registarAparelho().catch(() => { });
        await sincEnvelopesPendentes().catch(() => { }); // 2.14.3 (69): envelopes das contas criadas na Web que ficaram pendentes
        resumo.fim = agora();
        S.sync = { activa: false, fase: 'concluída', pct: 100, ultimo: resumo };
        return resumo;
      }
      throw new Error('a nuvem foi alterada por outro computador durante a sincronização; tente novamente');
    } catch (e) {
      // 2.14.1 (pedido 2): erros passageiros não chegam ao utilizador como falha – mensagem simples
      // com o que fazer; o detalhe técnico fica em est.ultimoErro (página Sincronização).
      const transitorio = /revisão|outro computador|Internet|rede|ocupado|limite|esgotado|fetch/i.test(e.message);
      // primeiro o detalhe técnico (registo de Sincronização para o Administrador), depois a mensagem simples
      S.est.ultimoErro = e.message; S.est.ultimaTentativa = agora();
      if (transitorio) {
        e.message = 'A sincronização não concluiu por uma falha passageira (rede instável ou nuvem ocupada). Tudo o que escreveu continua guardado neste aparelho; o programa volta a tentar sozinho. O detalhe técnico está na página Sincronização.';
        e.transitorio = true;
      }
      await persistirEst();
      S.sync = { activa: false, fase: 'erro', pct: 0, erro: e.message };
      throw e;
    } finally { syncEmCurso = null; }
  })());


  /* ---------------- 2.11: aparelhos ligados ---------------- */
  const OBJ_DISP = 'dispositivos-v1';
  let dispEnviado = 0, dispCache = null, dispQuando = 0;
  const descreverNavegador = () => {
    const ua = navigator.userAgent || '';
    const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
    const so = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
    const movel = /Android|iPhone|iPad|iPod|Mobile/.test(ua);
    return { nome: nav + (so ? ' em ' + so : ''), tipo: movel ? 'Telemóvel ou tablet (versão Web)' : 'Navegador (versão Web)' };
  };
  /* 2.21.0 (Fase 1): a lista é gravada com a chave geral pelo programa e pela Web. Uma lista que não abre
     (gravada por um programa 2.20 com a chave-mestra) NÃO é regravada – antes, cada lado apagava os aparelhos do outro. */
  const lerAparelhos = async () => {
    const o = await pedidoNuvem({ accao: 'obter', nome: OBJ_DISP });
    if (!o.conteudo) return {};
    try { return JSON.parse(dec.decode(await decifrar(S.chave, deB64(o.conteudo)))) || {}; } catch (e) { return null; }
  };
  const registarAparelho = async () => {
    if (!S.sess || Date.now() - dispEnviado < 10 * 60 * 1000) return;
    const m = await lerAparelhos(), d = descreverNavegador();
    if (!m) return; // ilegível com a chave desta conta: não se apaga a lista dos outros
    m[disp] = { nome: d.nome, tipo: d.tipo, versao: W.versao, ultimaSync: agora(), utilizador: S.sess.login, acesso: 'conta' };
    await guardarObjecto(OBJ_DISP, enc.encode(JSON.stringify(m)));
    dispEnviado = Date.now(); dispCache = m; dispQuando = Date.now();
  };
  const listarAparelhos = async () => {
    if (!dispCache || Date.now() - dispQuando > 60000) { try { dispCache = (await lerAparelhos()) || dispCache || {}; dispQuando = Date.now(); } catch (e) { dispCache = dispCache || {}; } }
    return Object.entries(dispCache).map(([id, d]) => Object.assign({ id, este: id === disp, acesso: d.acesso || (/Web/.test(d.tipo || '') ? 'conta' : 'segredo') }, d)).sort((a, b) => String(b.ultimaSync || '') < String(a.ultimaSync || '') ? -1 : 1);
  };

  /* ---------------- 2.11: fotografias, anexos e Biblioteca a pedido ----------------
     Os ficheiros ficam na nuvem (cifrados). Quando a página pede /anexos/…, /fotos-utilizadores/… ou
     /biblioteca/…, o navegador vai buscá-los, decifra-os e guarda uma cópia cifrada (IndexedDB). */
  const RE_FICH = /\/(anexos|fotos-utilizadores|biblioteca)\/([^?#]+)/;
  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', pdf: 'application/pdf', txt: 'text/plain;charset=utf-8', csv: 'text/csv;charset=utf-8', json: 'application/json', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip' };
  const mimeDe = n => MIME[(String(n).split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
  const casarFich = url => {
    let u; try { u = new URL(url, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin) return null;
    const mm = u.pathname.match(/\/api\/mensagens\/([A-Za-z0-9_-]+)\/anexos\/(\d+)$/);
    if (mm) return { tipo: 'msg', rel: mm[1] + '/' + mm[2], baixar: u.searchParams.get('baixar') === '1' };
    const mo = u.pathname.match(/\/api\/anexos\/([A-Za-z0-9_-]+)\/original$/); // 2.13 – original em alta qualidade
    if (mo) return { tipo: 'orig', rel: mo[1], baixar: u.searchParams.get('baixar') === '1' };
    if (/\/api\//.test(u.pathname)) return null;
    const m = u.pathname.match(RE_FICH); if (!m) return null;
    let rel; try { rel = m[2].split('/').map(decodeURIComponent).join('/'); } catch (e) { rel = m[2]; }
    return { tipo: m[1], rel, baixar: u.searchParams.get('baixar') === '1' };
  };
  const recusaFich = (tipo, rel) => {
    if (!S.sess) return [401, 'Sessão expirada. Entre novamente.'];
    if (S.sess.bloqueada) return [423, 'Sessão bloqueada.'];
    if (tipo === 'anexos') {
      if (S.sess.perfil === 'Consulta' && !Object.values(S.cols.funcionarios || {}).some(f => f.foto === rel)) return [403, 'O perfil Consulta não pode abrir documentos anexados.'];
      const a = Object.values(S.cols.anexos || {}).find(x => x.ficheiro === rel);
      if (a && !docVisivel('anexos', a)) return [403, 'Documento reservado (sem o acesso necessário).'];
      if (!a && !Object.values(S.cols.funcionarios || {}).some(f => f.foto === rel)) return [404, 'Documento sem registo.']; // 2.14 – A10
    }
    return null;
  };
  const anexoMsg = rel => { const [id, n] = rel.split('/'); const d = (S.cols.mensagens || {})[id]; return [d, d && (d.anexos || [])[+n]]; };
  const nomeFich = (tipo, rel) => { if (tipo === 'orig') { const a = (S.cols.anexos || {})[rel] || {}; return a.nomeEnviado || a.nomeOriginal || 'original'; } if (tipo === 'msg') { const a = anexoMsg(rel)[1]; return a ? a.nome : 'anexo'; } return nomeFich0(tipo, rel); };
  const nomeFich0 = (tipo, rel) => { if (tipo === 'anexos') { const a = Object.values(S.cols.anexos || {}).find(x => x.ficheiro === rel); if (a && a.nomeOriginal) return a.nomeOriginal; } return rel.split('/').pop(); };
  const emCurso = new Map(), urlsBlob = new Map();
  const obterFicheiro = (tipo, rel) => {
    const k = tipo + '/' + rel;
    if (emCurso.has(k)) return emCurso.get(k);
    const p = (async () => {
      await pronto();
      if (tipo === 'msg') { // 2.13 – anexo de mensagem: cifrado com a chave da própria mensagem
        if (!S.sess) { const e = new Error('Sessão expirada.'); e.st = 401; throw e; }
        const [d, a] = anexoMsg(rel);
        if (!d || !destinatarioMsg(d) || !a) { const e = new Error('Anexo inexistente.'); e.st = 404; throw e; }
        if (a.expirado === true || (a.expira && String(a.expira) < agora().slice(0, 10))) { const e = new Error('Este anexo já não está disponível (passou o prazo de guarda).'); e.st = 410; throw e; }
        if (!a.obj) { const e = new Error('O anexo ainda não chegou à nuvem: o computador de onde foi enviado tem de sincronizar.'); e.st = 404; throw e; }
        // 2.20.0 (7.4): os computadores com versões anteriores cifravam o envelope com a chave-mestra,
        // que a Web não tem – explicar em vez de «danificado»
        let cif; try { cif = await obterObjecto(a.obj, a.partes); } catch (e0) { if (a.ck === 'g' || /inexistente/.test(e0.message || '')) throw e0; const e = new Error('Este anexo foi enviado por um computador com uma versão anterior à 2.20.0 e só abre nesse computador (ou depois de o reenviar).'); e.st = 409; throw e; }
        return new Blob([await decifrar(await chaveDaMsg(d), cif)], { type: a.tipo || mimeDe(a.nome) });
      }
      if (tipo === 'orig') {
        if (!S.sess) { const e = new Error('Sessão expirada.'); e.st = 401; throw e; }
        const a = (S.cols.anexos || {})[rel];
        if (!a) { const e = new Error('Anexo inexistente.'); e.st = 404; throw e; }
        if (S.sess.perfil === 'Consulta' || !docVisivel('anexos', a)) { const e = new Error('Documento reservado.'); e.st = 403; throw e; }
        if (!a.sha256Original || !a.originalNuvem) { const e = new Error('O original em alta qualidade ainda não está na nuvem: o computador onde o documento foi anexado tem de sincronizar.'); e.st = 404; throw e; }
        const ck = kNS('fo:' + a.sha256Original); let claro = null;
        const g = await idbGet(ck).catch(() => null); if (g) { try { claro = await decifrar(S.chave, new Uint8Array(g)); } catch (e) { claro = null; } }
        if (!claro) { claro = await obterObjecto('orig-' + a.sha256Original.slice(0, 32), a.originalNuvem); if (await sha256hex(claro) !== a.sha256Original) { const e = new Error('O original recebido não confere (SHA-256 diferente).'); e.st = 502; throw e; } cifrar(S.chave, claro).then(c => idbSet(ck, c)).catch(() => { }); }
        auditar('anexos:original', 'anexos', rel, 'Abriu o original em alta qualidade');
        return new Blob([claro], { type: a.mimeOriginal || mimeDe(a.nomeEnviado || a.nomeOriginal || '') });
      }
      const rec = recusaFich(tipo, rel); if (rec) { const e = new Error(rec[1]); e.st = rec[0]; throw e; }
      // 2.14.3 (100): um ficheiro que ainda não está no manifesto (adiado ou publicado depois da
      // última sincronização) não falha logo: sincroniza uma vez e tenta outra vez; só depois
      // devolve a razão clara.
      const achar = async () => {
        let e2 = S.man && entradaFlex(S.man.entradas, k);
        if (!e2 || e2.apagado) { const pf = ((await lerCifrado('pend-fich').catch(() => null)) || []).find(x => x.k === k); if (pf) e2 = pf; }
        if (!e2 || e2.apagado) { const [m2] = await obterManifesto(); S.man = m2; e2 = entradaFlex(m2.entradas, k); }
        return e2;
      };
      let ent = await achar();
      if ((!ent || ent.apagado) && navigator.onLine && !S._fichReintento) {
        S._fichReintento = true;
        try { await sincronizar('ficheiro pedido'); } catch (e2) { }
        S._fichReintento = false;
        ent = await achar();
      }
      if (!ent || ent.apagado) { const e = new Error('Este documento ainda não chegou à nuvem da Repartição. Razão: o computador de onde ele vem tem de sincronizar (ou os documentos grandes estão adiados – Sincronização › Estado). Tente «Sincronizar Agora» e abra outra vez.'); e.st = 404; throw e; }
      const ck = kNS('fx:' + ent.sha);
      let claro = null;
      const guardado = await idbGet(ck).catch(() => null);
      if (guardado) { try { claro = await decifrar(S.chave, new Uint8Array(guardado)); } catch (e) { claro = null; } }
      if (!claro) {
        try { claro = await obterObjecto(ent.obj, ent.partes); }
        catch (e) {
          // 2.21.0 (Fase 1): o documento não abre na nuvem – fica registado para quem o tem o reenviar (auto-reparação)
          if (objDanificado(e) && ent.sha && S.man) {
            const kk = Object.keys(S.man.entradas || {}).find(x => S.man.entradas[x] === ent) || k;
            actualizarAvarias([{ k: kk, sha: ent.sha, obj: ent.obj, disp, quando: agora(), erro: /inexistente/.test(e.message) ? 'objecto em falta na nuvem' : 'objecto danificado ou cifrado com outra chave' }], [], S.man).catch(() => { });
            const er = new Error('Este documento está em falta ou danificado na nuvem. Ficou registado: o computador que o tem volta a enviá-lo na próxima sincronização. Tente de novo mais tarde.'); er.st = 502; throw er;
          }
          throw e;
        }
        cifrar(S.chave, claro).then(c => idbSet(ck, c)).catch(() => { });
      }
      return new Blob([claro], { type: mimeDe(rel) });
    })();
    emCurso.set(k, p); p.catch(() => emCurso.delete(k));
    return p;
  };
  const urlDoFicheiro = async (tipo, rel) => {
    const k = tipo + '/' + rel;
    if (!urlsBlob.has(k)) urlsBlob.set(k, URL.createObjectURL(await obterFicheiro(tipo, rel)));
    return urlsBlob.get(k);
  };
  // usado pelo visualizador (R.verFicheiro) e pelas ligações «Transferir»
  /* 2.16.1 – CAUSA da «Sessão expirada» no PROGRAMA ao abrir e extrair documentos: esta função do
     motor da Web estava sempre activa, também dentro do programa, onde não há sessão Web → «Sessão
     expirada». Agora só funciona na versão Web; no programa devolve null e o ficheiro vem do programa. */
  window.SGRH_FICHEIRO = async url => { if (MODO !== 'web') return null; const c = casarFich(url); if (!c) return null; return { url: await urlDoFicheiro(c.tipo, c.rel), nome: nomeFich(c.tipo, c.rel), baixar: c.baixar }; };
  const trocarFonte = el => {
    const atr = el.tagName === 'OBJECT' ? 'data' : 'src';
    const v = el.getAttribute(atr); if (!v || v.startsWith('blob:') || v.startsWith('data:')) return;
    const c = casarFich(v); if (!c) return;
    el.setAttribute(atr, 'data:image/gif;base64,R0lGODlhAQABAAAAACw='); el.dataset.sgrhFonte = v;
    urlDoFicheiro(c.tipo, c.rel).then(b => { if (el.dataset.sgrhFonte === v) el.setAttribute(atr, b); }).catch(() => { if (el.tagName === 'IMG') { el.style.visibility = 'hidden'; el.dispatchEvent(new Event('error')); } }); // 2.14 – a página pode mostrar uma indicação
  };
  const varrer = raiz => { if (!raiz || raiz.nodeType !== 1) return; if (/^(IMG|IFRAME|EMBED|SOURCE|OBJECT)$/.test(raiz.tagName)) trocarFonte(raiz); raiz.querySelectorAll && raiz.querySelectorAll('img[src],iframe[src],embed[src],source[src],object[data]').forEach(trocarFonte); };
  // 2.14.8: estes interceptos de documento só se ligam com o motor ACTIVO (versão Web). No computador,
  // as imagens e ligações continuam a ser servidas pelo programa — como sempre foi.
  let interceptosLigados = false;
  const ligarInterceptosDocumento = () => {
    if (interceptosLigados || MODO !== 'web') return;
    interceptosLigados = true;
    new MutationObserver(ms => ms.forEach(m => { if (m.type === 'attributes') varrer(m.target); else m.addedNodes.forEach(varrer); })).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'data'] });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => varrer(document.body)); else varrer(document.body);
    const transferirBlob = (href, nome) => { const a = document.createElement('a'); a.href = href; a.download = nome || ''; document.body.appendChild(a); a.click(); a.remove(); };
    document.addEventListener('click', ev => {
      if (ev.defaultPrevented || ev.button !== 0) return;
      const a = ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
      const c = casarFich(a.getAttribute('href')); if (!c) return;
      ev.preventDefault();
      const nome = nomeFich(c.tipo, c.rel);
      if (c.baixar || a.hasAttribute('download')) urlDoFicheiro(c.tipo, c.rel).then(u => transferirBlob(u, nome)).catch(e => window.R && R.erro ? R.erro(e) : alert(e.message));
      else if (window.R && R.verFicheiro) R.verFicheiro(a.getAttribute('href'), nome, '');
    }, true);
  };

  /* ---------------- entrada ---------------- */
  const pinHash = async (pin, sal) => { const k = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']); return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('sgrh-pin|' + sal), iterations: 310000 }, k, 256))); };
  const idWeb = async login => (await sha256hex(enc.encode('sgrh-web|' + login))).slice(0, 32);
  // 2.14.8: o endereço do serviço pode também ser escrito pelo utilizador no ecrã de entrada
  // («Configurar a ligação ao Google») e fica no localStorage — vale quando a pasta publicada não
  // traz config-web.js com o endereço embutido.
  const urlServico = () => {
    let guardada = '';
    try { guardada = String(localStorage.getItem('sgrh-web-servico') || '').trim(); } catch (e) { }
    if (/^https:\/\//i.test(guardada)) return guardada;
    try { return dec.decode(deB64(W.s || '')).split('').reverse().join(''); } catch (e) { return ''; }
  };
  const obterEnvelopes = async (fresco) => {
    let m = {};
    try { m = JSON.parse(localStorage.getItem('sgrh-web-acesso') || '{}'); } catch (e) { }
    if (fresco || !Object.keys(m).length) {
      const juntarM = n => Object.entries(n || {}).forEach(([k, v]) => { if (!m[k] || (v.t || '') > (m[k].t || '')) m[k] = v; });
      try { const r = await fetchOriginal('acesso-web.json', { cache: 'no-store' }); if (r.ok) juntarM(await r.json()); } catch (e) { }
      const u = urlServico();
      if (u) try { const r = await fetchOriginal(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accao: 'acesso_web' }) }); const o = await r.json(); if (o.ok && o.conteudo) juntarM(JSON.parse(dec.decode(deB64(o.conteudo)))); } catch (e) { }
      localStorage.setItem('sgrh-web-acesso', JSON.stringify(m));
    }
    return m;
  };
  const abrirEnvelope = async (e, senha) => {
    /* 2.14.7 (auditoria 10): só o falhanço de CIFRA (palavra-passe errada ou payload adulterado –
       OperationError do GCM) devolve null; erros de código propaguem-se em vez de serem absorvidos */
    const abrir = async () => {
      if (!e || e.x) return null;
      // 2.14.2 (ponto 0): envelopes antigos da 2.14.1 com o hash fora da cifra («cred») nunca são
      // usados nem abertos – são material exposto; a sincronização substitui-os.
      if (e.cred) return null;
      // 2.14.2 (ponto 0): o envelope traz só o sal da palavra-passe (su) e as iterações (it).
      // O hash refaz-se a partir da palavra-passe escrita e só depois deriva a chave do envelope;
      // uma palavra-passe errada falha ao abrir (GCM).
      if (e.su && e.it) {
        const salH = new Uint8Array(String(e.su).match(/../g).map(x => parseInt(x, 16)));
        const hCalc = hex(await pbkdf2(senha, salH, +e.it || 210000));
        const k = await pbkdf2(hCalc, deB64(e.s), 310000);
        return JSON.parse(dec.decode(await aesAbrir(k, deB64(e.n), deB64(e.c), enc.encode('SGRH-WEB-1'))));
      }
      const k = await pbkdf2(senha, deB64(e.s), 310000);
      return JSON.parse(dec.decode(await aesAbrir(k, deB64(e.n), deB64(e.c), enc.encode('SGRH-WEB-1'))));
    };
    try { return await abrir(); }
    catch (x) {
      if (x && (x.name === 'OperationError' || /operation|decryption/i.test(String(x.message || x)))) return null;
      throw x;
    }
  };
  const verificaSenha = async (u, senha) => {
    if (!u || !u.salt || !u.hash) return false;
    const iter = u.iteracoes > 0 ? u.iteracoes : (u.iteracoes == null ? 120000 : 210000);
    const sal = new Uint8Array(u.salt.match(/../g).map(h => parseInt(h, 16)));
    return hex(await pbkdf2(senha, sal, iter)) === u.hash;
  };
  const tentativas = () => { try { return JSON.parse(localStorage.getItem('sgrh-web-tent') || '[]').filter(t => Date.now() - t < 9e5); } catch (e) { return []; } };

  const carregarLocal = async () => {
    S.est = (await idbGet(kNS('est'))) || { base: {}, revisao: 0, ultimaSync: '', ultimoErro: '' };
    S.est.base = S.est.base || {};
    let algum = false;
    for (const c of COLECOES) {
      const a = await lerCifrado('col:' + c).catch(() => null); if (a) algum = true;
      S.cols[c] = paraMapa(a || []);
      S.base[c] = paraMapa((await lerCifrado('base:' + c).catch(() => null)) || []);
    }
    S.cfg = (await lerCifrado('cfg').catch(() => null)) || {};
    S.aud = (await lerCifrado('aud').catch(() => null)) || [];
    S.conflitos = (await lerCifrado('conflitos').catch(() => null)) || [];
    S.carregado = true;
    return algum;
  };
  const abrirSessao = (u) => {
    S.sess = { uid: u.id, login: String(u.utilizador).toLowerCase(), nome: u.nome || '', perfil: u.perfil, acessos: Array.isArray(u.acessos) ? u.acessos : String(u.acessos || '').split(/[,;]\s*/).filter(Boolean), maximo: u.maximo === true, acessosAte: (u.acessosAte && typeof u.acessosAte === 'object') ? u.acessosAte : {}, bloqueada: false };
  };
  /* 2.11 – a chave e a ligação nunca ficam em claro no armazenamento do separador: vão cifradas com uma
     chave do navegador que não pode ser exportada (guardada no IndexedDB e renovada ao sair) */
  const chaveSessao = async (nova) => {
    let k = nova ? null : await idbGet('chave-sessao').catch(() => null);
    if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await idbSet('chave-sessao', k); }
    return k;
  };
  const guardarSessao = async () => {
    const k = await chaveSessao(false);
    const n = crypto.getRandomValues(new Uint8Array(12));
    // 2.14.3 (54): as chaves reservadas da conta («kr») seguem no mesmo envelope cifrado da sessão
    // 2.14.5 (S-01/R-01): cs (credencial da conta), kp/ci (pedidos e código da instituição) e a
    // chave GERAL substituem o segredo e a chave-mestra, que já não existem na Web
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: n }, k, enc.encode(JSON.stringify({ lig: S.lig, k: b64(S.chave), kr: S.kr ? Object.fromEntries(Object.entries(S.kr).map(([x, y]) => [x, b64(y)])) : null, mp: S.msgPriv ? b64(S.msgPriv) : '', cs: S.cs, kp: S.kp ? b64(S.kp) : '', ci: S.ci || '' }))));
    sessionStorage.setItem('sgrh-web-sessao', JSON.stringify({ v: 3, n: b64(n), c: b64(c), ns: S.ns, uid: S.sess.uid, bloqueada: S.sess.bloqueada, quando: S.quandoSessao || '' }));
  };
  const restaurarSessao = async () => {
    let s; try { s = JSON.parse(sessionStorage.getItem('sgrh-web-sessao') || 'null'); } catch (e) { }
    if (!s) return false;
    // 2.14.5 (S-01): sessões do modelo antigo (v2, com segredo e chave-mestra) não servem – entram de novo
    if (s.v !== 3) { sessionStorage.removeItem('sgrh-web-sessao'); return false; }
    try { const k = await chaveSessao(false); const o = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(s.n) }, k, deB64(s.c)))); s.lig = o.lig; s.k = o.k; s.kr = o.kr; s.mp = o.mp; s.cs = o.cs; s.kp = o.kp; s.ci = o.ci; }
    catch (e) { sessionStorage.removeItem('sgrh-web-sessao'); return false; }
    if (!s.lig || !s.k || !s.cs) return false;
    S.lig = s.lig; S.chave = deB64(s.k); S.cs = s.cs; S.kp = s.kp ? deB64(s.kp) : null; S.ci = s.ci || ''; S.kr = s.kr ? Object.fromEntries(Object.entries(s.kr).map(([x, y]) => [x, deB64(y)])) : null; S.ns = s.ns; S.msgPriv = s.mp ? deB64(s.mp) : null; S._msgKey = null; S.quandoSessao = s.quando || '';
    await carregarLocal();
    const u = S.cols.utilizadores[s.uid]; if (!u || u.activo === false) return false;
    // 2.14.3 (69): sessão terminada pelo Administrador (Terminar Sessões) já não volta a entrar
    if (u.revogadoEm && S.quandoSessao && u.revogadoEm > S.quandoSessao) { sessionStorage.removeItem('sgrh-web-sessao'); return false; }
    abrirSessao(u); S.sess.bloqueada = !!s.bloqueada;
    return true;
  };
  let prontoP = null;
  const pronto = () => prontoP || (prontoP = restaurarSessao().catch(() => false));

  /* camada de progresso da primeira transferência */
  const camada = (txt, pct) => {
    let c = document.getElementById('web-prog');
    if (txt == null) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = 'web-prog'; c.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,30,50,.55);display:flex;align-items:center;justify-content:center;font-family:inherit'; c.innerHTML = '<div style="background:#fff;color:#123;border-radius:14px;padding:22px 26px;width:min(420px,90vw);box-shadow:0 10px 40px rgba(0,0,0,.3)"><h3 style="margin:0 0 6px">A preparar este navegador</h3><p id="web-prog-t" style="margin:0 0 12px;color:#556;font-size:14px"></p><div style="height:10px;background:#e6edf3;border-radius:6px;overflow:hidden"><i id="web-prog-b" style="display:block;height:100%;width:2%;background:#0b5cab;transition:width .3s"></i></div><p style="margin:10px 0 0;font-size:12px;color:#778">Os dados são transferidos uma vez e ficam cifrados neste navegador.</p></div>'; document.body.appendChild(c); }
    c.querySelector('#web-prog-t').textContent = txt; c.querySelector('#web-prog-b').style.width = Math.max(2, pct || 0) + '%';
  };

  const entrar = async (utilizador, senha) => {
    const login = String(utilizador || '').trim().toLowerCase();
    if (tentativas().length >= 6) return [429, { erro: 'Demasiadas tentativas falhadas. Aguarde 15 minutos.' }];
    const id = await idWeb(login);
    let envs = await obterEnvelopes(false), p = await abrirEnvelope(envs[id], senha);
    if (!p) { envs = await obterEnvelopes(true); p = await abrirEnvelope(envs[id], senha); }
    const falhar = () => { const t = tentativas(); t.push(Date.now()); localStorage.setItem('sgrh-web-tent', JSON.stringify(t)); return [401, { erro: Object.keys(envs).length ? 'Utilizador ou palavra-passe incorrectos. (Se a conta é nova ou mudou a palavra-passe há pouco, entre uma vez no programa do computador.)' : 'Esta versão Web ainda não tem contas com acesso: o Administrador máximo deve preparar a pasta do site no programa do computador.' }]; };
    if (!p || p.u !== login) return falhar();
    // 2.14.5 (S-07): pacote coerente – um envelope do modelo antigo (v3, publicado por um programa
    // anterior à 2.14.5) não serve: a Web explica o passo a dar
    if (p.v !== 4) return [409, { erro: 'O pacote da Web é de outra versão – o Administrador deve preparar a Pasta do Site outra vez no programa ' + W.versao + ' (Sincronização › Versão Web) e publicá-la.' }];
    if (!p.cs) return falhar();
    S.lig = { url: p.url, p: p.p }; S.chave = deB64(p.kg); S.cs = p.cs; S.kp = p.kp ? deB64(p.kp) : null; S.ci = p.ci || ''; S.kr = p.kr ? Object.fromEntries(Object.entries(p.kr).map(([x, y]) => [x, deB64(y)])) : null; S.ns = (await sha256hex(enc.encode(p.p))).slice(0, 10);
    S.quandoSessao = agora();
    const temLocal = await carregarLocal();
    if (!temLocal || !Object.keys(S.cols.utilizadores).length) {
      camada('A ligar à nuvem da Repartição…', 3);
      try { await sincronizar('primeira entrada', (f, pct) => camada(window.R && R.nomeFaseHumana ? R.nomeFaseHumana(f) : f.replace(/^dados: /, 'A receber: '), pct)); }
      catch (e) { camada(null); return [502, { erro: 'Não foi possível transferir os dados: ' + e.message }]; }
      camada(null);
    }
    const u = Object.values(S.cols.utilizadores).find(x => String(x.utilizador).toLowerCase() === login);
    if (!u || u.activo === false || !(await verificaSenha(u, senha))) return falhar();
    localStorage.removeItem('sgrh-web-tent');
    S.msgPriv = await abrirChaveMsg(u, senha); S._msgKey = null;
    abrirSessao(u); await guardarSessao();
    try { localStorage.setItem('sgrh-web-inst', JSON.stringify({ instituicao: S.cfg.instituicao || null, temaPadrao: S.cfg.temaPadrao || null })); } catch (e) { }
    auditar('entrar', 'sessao', '', 'Entrada no sistema pela versão Web');
    if (temLocal) setTimeout(() => sincronizar('entrada').catch(() => { }), 1500);
    return [200, { ok: true, eu: publicUser(u) }];
  };



  /* 2.12 – conversas do assistente por utilizador, as mesmas no programa e na versão Web (objecto cifrado
     na nuvem com o mesmo nome que o programa usa) */
  const nomeHistNuvem = async uid => 'assist-' + (await sha256hex(enc.encode('sgrh-assist|' + uid))).slice(0, 24) + '.bin';
  let histRecebidoEm = 0;
  const enviarHistNuvem = async l => { const c = await cifrar(S.chave, enc.encode(JSON.stringify(l))); await pedidoNuvem({ accao: 'guardar', nome: await nomeHistNuvem(S.sess.uid), sha: await sha256hex(c), conteudo: b64(c) }); };
  const historicoAssistente = async () => {
    let local = (await lerCifrado('hist:' + S.sess.uid).catch(() => null)) || [];
    if (Date.now() - histRecebidoEm > 5 * 60000) {
      histRecebidoEm = Date.now();
      try {
        const o = await pedidoNuvem({ accao: 'obter', nome: await nomeHistNuvem(S.sess.uid) });
        if (o.conteudo) {
          const rem = JSON.parse(dec.decode(await decifrar(S.chave, deB64(o.conteudo)))) || [];
          const visto = new Set(local.map(t => t.quando + t.papel + t.texto)); let novos = 0;
          rem.forEach(t => { if (!visto.has(t.quando + t.papel + t.texto)) { local.push(t); novos++; } });
          if (novos) { local.sort((a, b) => String(a.quando) < String(b.quando) ? -1 : 1); local = local.slice(-300); await guardarCifrado('hist:' + S.sess.uid, local); }
        }
      } catch (e) { }
    }
    return local;
  };

  /* ---------------- 2.13: pedidos de acesso também na versão Web (o mesmo objecto cifrado da nuvem) ---------------- */
  // 2.14.5 (S-01/R-01): a chave dos pedidos de acesso e o código da instituição vêm no envelope
  // dos Administradores («kp» e «ci») – a Web deixou de ter o segredo de que derivavam
  const chavePedidos = async () => { if (!S.kp) throw new Error('Sem a chave dos pedidos de acesso: entre uma vez pelo programa de computador com a conta de Administrador.'); return S.kp; };
  const codigoInstituicao = async () => S.ci || '';
  // 2.14 – controlo de versão: guarda-se o resumo do que se leu; ao gravar, o script recusa se outro aparelho gravou entretanto
  const lerPedidos = async () => { const o = await pedidoNuvem({ accao: 'obter', nome: 'pedidos-acesso.bin' }); if (!o.conteudo) { S._shaPed = ''; return []; } const b = deB64(o.conteudo); S._shaPed = await sha256hex(b); return JSON.parse(dec.decode(await decifrar(await chavePedidos(), b))) || []; };
  const gravarPedidos = async l => {
    const lim = R.dataISODeslocada(-90);
    let k = l.filter(p => p.estado === 'pendente' || String(p.criado) >= lim); if (k.length > 200) k = k.slice(-200);
    const c = await cifrar(await chavePedidos(), enc.encode(JSON.stringify(k)));
    const r = await pedidoNuvem({ accao: 'guardar', nome: 'pedidos-acesso.bin', sha: await sha256hex(c), conteudo: b64(c), shaBase: S._shaPed == null ? undefined : S._shaPed });
    if (r && r.conflito) { const e = new Error('conflito'); e.conflito = true; throw e; }
    S._shaPed = await sha256hex(c);
  };
  const rotasAcesso = async (cam, met, corpo) => {
    if (cam === '/api/acesso/pedidos') {
      if (S.sess.perfil !== 'Administrador') return ERR(403, 'Só os Administradores vêem os pedidos de acesso.');
      const codigo = await codigoInstituicao();
      try {
        const l = await lerPedidos();
        return R200({ ligado: true, codigo, pedidos: l.slice().reverse().map(p => ({ id: p.id, nome: p.nome, utilizador: p.utilizador, email: p.email, telefone: p.telefone, cargo: p.cargo, local: p.local, perfilPedido: p.perfilPedido, motivo: p.motivo, criado: p.criado, computador: p.computador, estado: p.estado, resposta: { por: (p.resposta || {}).por, quando: (p.resposta || {}).quando, perfil: (p.resposta || {}).perfil, motivo: (p.resposta || {}).motivo } })) });
      } catch (e) {
        // 2.14.8 (revisão): lista ilegível (a chave dos pedidos mudou com a troca do segredo) é
        // recuperável — a resposta diz-o e o Administrador máximo pode reiniciar a lista.
        const ilegivel = /cifrado|GCM|OperationError|chave dos pedidos|não pôde ser aberta/i.test(String(e.message || e)) && !/Internet|rede|ocupado/i.test(String(e.message || e));
        return R200({ ligado: true, erro: e.message, ilegivel, codigo, pedidos: [] });
      }
    }
    /* 2.14.8 (revisão): reiniciar a lista de pedidos de acesso — escreve uma lista vazia com a
       chave ACTUAL, substituindo a que ficou ilegível depois de uma troca de segredo. */
    if (cam === '/api/acesso/reiniciar' && met === 'POST') {
      if (!S.sess.maximo) return ERR(403, 'Só o Administrador máximo pode reiniciar a lista de pedidos de acesso.');
      if (!(await confSenha(corpo))) return ERR(403, 'Confirme com a sua palavra-passe para reiniciar a lista (campo «confirmo»).');
      await chavePedidos();
      S._shaPed = null;
      await gravarPedidos([]);
      auditar('reiniciar pedidos de acesso', 'sistema', '', 'Reiniciou a lista de pedidos de acesso da nuvem (a lista anterior estava ilegível com a chave actual)');
      return R200({ ok: true });
    }
    if (cam === '/api/acesso/decidir' && met === 'POST') {
      if (S.sess.perfil !== 'Administrador') return ERR(403, 'Só os Administradores decidem os pedidos de acesso.');
      const q = corpo || {}; let perfil = ['Administrador', 'Técnico de RH', 'Técnico Sénior', 'Consulta'].includes(q.perfil) ? q.perfil : 'Consulta';
      if (q.aprovar && (perfil === 'Administrador' || q.maximo) && !S.sess.maximo) return ERR(403, 'Só o Administrador máximo pode dar o perfil de Administrador.');
      const l = await lerPedidos(); const p = l.find(x => x.id === q.id);
      if (!p || p.estado !== 'pendente') return ERR(404, 'Pedido não encontrado ou já decidido.');
      const resp = { por: S.sess.login, quando: agora(), motivo: String(q.motivo || '').trim() };
      if (q.aprovar) {
        if (Object.values(S.cols.utilizadores).some(u => u.utilizador === p.utilizador)) return ERR(409, 'Já existe uma conta com esse utilizador.');
        const ef = await crypto.subtle.generateKey({ name: 'X25519' }, true, ['deriveBits']);
        const pub = await crypto.subtle.importKey('raw', deB64(p.pub), { name: 'X25519' }, true, []);
        const seg = new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: pub }, ef.privateKey, 256));
        const k = new Uint8Array(await crypto.subtle.digest('SHA-256', juntar(seg, enc.encode('|sgrh-acesso|v1'))));
        const id = novoID('UT'), t = agora();
        S.cols.utilizadores[id] = { id, utilizador: p.utilizador, nome: p.nome, email: p.email, telefone: p.telefone, cargo: p.cargo, perfil, maximo: !!(q.maximo && S.sess.maximo), activo: true, hash: p.hash, salt: p.salt, iteracoes: p.iteracoes > 0 ? p.iteracoes : 210000, acessos: q.acessos || [], unidadeId: q.unidadeId || '', criadoEm: t, criadoPor: S.sess.login, origem: 'pedido de acesso', actualizadoEm: t }; // 2.14.1 (pedido 57): iterações de quem gerou o hash
        await persistir('utilizadores'); alterou();
        resp.perfil = perfil; resp.efemera = b64(new Uint8Array(await crypto.subtle.exportKey('raw', ef.publicKey))); resp.chave = b64(await cifrar(k, S.chave));
        p.estado = 'aprovado'; auditar('criar', 'utilizadores', id, 'Aprovou o pedido de acesso de ' + p.nome + ' (' + perfil + ')');
      } else { p.estado = 'recusado'; auditar('recusar acesso', 'sistema', '', 'Recusou o pedido de acesso de ' + p.nome); }
      p.resposta = resp; p.hash = ''; p.salt = '';
      try { await gravarPedidos(l); } catch (e) {
        if (!e.conflito) throw e;
        for (let t = 0; t < 4; t++) { // outro aparelho gravou ao mesmo tempo: reaplicar a decisão sobre a lista nova
          await new Promise(ok => setTimeout(ok, 300 * (t + 1)));
          const l2 = await lerPedidos(); l2.forEach(x => { if (x.id === p.id) Object.assign(x, { estado: p.estado, resposta: p.resposta, hash: '', salt: '' }); });
          try { await gravarPedidos(l2); break; } catch (e2) { if (!e2.conflito || t === 3) throw e2; }
        }
      }
      if (q.aprovar) sincronizar('conta aprovada').catch(() => { });
      const corpoEmail = q.aprovar ? `Caro(a) ${p.nome},\n\nO seu pedido de acesso ao SGRH-Marávia foi aprovado com o perfil «${perfil}».\n\nAbra o SGRH-Marávia no computador onde fez o pedido e clique em «Já fiz um pedido – ver a resposta»; depois entre com o utilizador «${p.utilizador}» e a palavra-passe que escolheu.\n\nRepartição de Recursos Humanos` : `Caro(a) ${p.nome},\n\nO seu pedido de acesso ao SGRH-Marávia não foi aprovado.${resp.motivo ? '\n\nMotivo: ' + resp.motivo : ''}\n\nRepartição de Recursos Humanos`;
      const ass = q.aprovar ? '[SGRH-Marávia] O seu acesso foi aprovado' : '[SGRH-Marávia] Pedido de acesso não aprovado';
      if (p.email) sha256hex(enc.encode(p.email + '\n' + ass + '\n' + corpoEmail)).then(sh => pedidoNuvem({ accao: 'aviso', nome: 'aviso', sha: sh, para: p.email, assunto: ass, corpo: corpoEmail })).catch(() => { });
      return R200({ ok: true, estado: p.estado });
    }
    return null;
  };

  /* ---------------- 2.12: mensagens privadas também na versão Web ----------------
     As mesmas chaves do programa (X25519): a chave privada vem da conta, trancada com a palavra-passe,
     e só é aberta em memória depois de entrar. Nem o serviço da nuvem nem o GitHub lêem as mensagens. */
  const CTX_MSG = enc.encode('|sgrh-mensagem|v1');
  const b64url = u8 => b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const deB64url = t => deB64(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4));
  const abrirChaveMsg = async (u, senha) => {
    try {
      if (u.chavePub && u.chavePrivCif && u.salMsg) {
        const priv = await decifrar(await pbkdf2(senha, deB64(u.salMsg), 120000), deB64(u.chavePrivCif));
        return priv.length === 32 ? priv : null;
      }
      // primeira vez (conta que nunca usou as mensagens): cria o par de chaves, como o programa
      const kp = await crypto.subtle.generateKey({ name: 'X25519' }, true, ['deriveBits']);
      const priv = deB64url((await crypto.subtle.exportKey('jwk', kp.privateKey)).d);
      const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
      const sal = crypto.getRandomValues(new Uint8Array(16));
      const u2 = structuredClone(u); u2.chavePub = b64(pub); u2.salMsg = b64(sal); u2.chavePrivCif = b64(await cifrar(await pbkdf2(senha, sal, 120000), priv)); u2.actualizadoEm = agora();
      S.cols.utilizadores[u.id] = u2; await persistir('utilizadores'); alterou();
      return priv;
    } catch (e) { return null; }
  };
  const chavePrivMsg = async () => {
    if (!S.msgPriv) throw new Error('sem chave');
    if (!S._msgKey) { const u = S.cols.utilizadores[S.sess.uid]; S._msgKey = await crypto.subtle.importKey('jwk', { kty: 'OKP', crv: 'X25519', d: b64url(S.msgPriv), x: b64url(deB64(u.chavePub)) }, { name: 'X25519' }, false, ['deriveBits']); }
    return S._msgKey;
  };
  const segredoMsg = async (priv, pubBytes) => {
    const pub = await crypto.subtle.importKey('raw', pubBytes, { name: 'X25519' }, true, []);
    const seg = new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: pub }, priv, 256));
    return new Uint8Array(await crypto.subtle.digest('SHA-256', juntar(seg, CTX_MSG)));
  };
  const abrirPara = async t => decifrar(await segredoMsg(await chavePrivMsg(), deB64(t.e)), deB64(t.c));
  const trancarPara = async (pubB64, chave) => {
    const ef = await crypto.subtle.generateKey({ name: 'X25519' }, true, ['deriveBits']);
    const k = await segredoMsg(ef.privateKey, deB64(pubB64));
    return { e: b64(new Uint8Array(await crypto.subtle.exportKey('raw', ef.publicKey))), c: b64(await cifrar(k, chave)) };
  };
  const destinatarioMsg = d => d.de === S.sess.login || (Array.isArray(d.para) && d.para.includes(S.sess.login));
  const chaveDaMsg = async d => { const t = (d.chaves || {})[S.sess.login]; if (!t) throw new Error('Esta mensagem não está trancada para si.'); return abrirPara(t); };
  const rotasMensagens = async (cam, met, corpo) => {
    if (cam === '/api/mensagens/contactos') return R200(Object.values(S.cols.utilizadores).filter(u => u.activo !== false).map(u => ({ utilizador: u.utilizador, nome: u.nome, cargo: u.cargo, temChave: !!u.chavePub })).sort((a, b) => String(a.nome).localeCompare(String(b.nome))));
    if (cam === '/api/presenca') return R200([]);
    if (cam === '/api/mensagens/novas') {
      let n = 0, ult = '';
      Object.values(S.cols.mensagens || {}).forEach(d => { if (!destinatarioMsg(d)) return; if ((d.actualizadoEm || '') > ult) ult = d.actualizadoEm; if (d.de !== S.sess.login && !d.apagada && !(d.lidas || {})[S.sess.login]) n++; });
      return R200({ naoLidas: n, ultima: ult });
    }
    if (cam === '/api/mensagens' && met === 'GET') {
      const l = Object.values(S.cols.mensagens || {}).filter(d => destinatarioMsg(d) && !d.rastoRemovido).sort((a, b) => String(a.quando) < String(b.quando) ? -1 : 1);
      let naoLidas = 0; const hoje = agora().slice(0, 10); const out = [];
      for (const d of l) {
        const m = { id: d.id, de: d.de, deNome: d.deNome, para: d.para, todos: d.todos, orientacao: d.orientacao, quando: d.quando, resposta: d.resposta, editadaEm: d.editadaEm };
        if (d.apagada) { Object.assign(m, { apagada: true, lida: true, texto: '' }); out.push(m); continue; }
        if (Array.isArray(d.anexos) && d.anexos.length) m.anexos = d.anexos.map(a => ({ nome: a.nome, tipo: a.tipo, tam: a.tam, expira: a.expira, expirado: a.expirado === true || String(a.expira) < hoje, naNuvem: !!a.obj }));
        m.lida = !!(d.lidas || {})[S.sess.login]; if (d.de === S.sess.login) m.lidaPor = d.lidas; if (!m.lida) naoLidas++;
        try { const c = JSON.parse(dec.decode(await decifrar(await chaveDaMsg(d), deB64(d.cif)))); m.texto = c.texto; m.assunto = c.assunto; } catch (e) { m.fechada = true; }
        out.push(m);
      }
      return R200({ mensagens: out, naoLidas, chave: !!S.msgPriv });
    }
    if (cam === '/api/mensagens' && met === 'POST') {
      const texto = String(corpo.texto || '').trim();
      if (Array.isArray(corpo.anexos) && corpo.anexos.length > 5) return ERR(400, 'No máximo 5 anexos por mensagem.');
      if (!texto || texto.length > 8000) return ERR(400, 'Escreva a mensagem (até 8000 caracteres).');
      if (corpo.todos && S.sess.perfil !== 'Administrador') return ERR(403, 'Só os Administradores enviam orientações a todos.');
      if (!S.msgPriv) return ERR(409, 'Para usar as mensagens, termine a sessão e volte a entrar (é preciso a sua palavra-passe para abrir a sua chave).');
      const eu = S.cols.utilizadores[S.sess.uid]; const pubs = {}; if (eu && eu.chavePub) pubs[S.sess.login] = eu.chavePub;
      const destinos = new Set((corpo.para || []).map(x => String(x).trim().toLowerCase())); const semChave = [];
      Object.values(S.cols.utilizadores).forEach(u => { const lg = String(u.utilizador).toLowerCase(); if (u.activo === false || lg === S.sess.login) return; if (corpo.todos || destinos.has(lg)) { if (u.chavePub) pubs[lg] = u.chavePub; else semChave.push(u.nome); } });
      if (Object.keys(pubs).length < 2) return ERR(400, 'O destinatário ainda não abriu as mensagens no programa nem na versão Web (a chave dele é criada na primeira entrada). Tente mais tarde.');
      const chave = crypto.getRandomValues(new Uint8Array(32)); const id = novoID('MS');
      const cif = await cifrar(chave, enc.encode(JSON.stringify({ texto, assunto: String(corpo.assunto || '').trim() })));
      const chaves = {}, para = [];
      for (const [lg, p] of Object.entries(pubs)) { try { chaves[lg] = await trancarPara(p, chave); if (lg !== S.sess.login) para.push(lg); } catch (e) { } }
      const t = agora();
      // 2.13 – anexos também pela versão Web: cifrados com a chave da mensagem e enviados para a nuvem
      const anexos = []; const expira = R.dataISODeslocada(30);
      for (const [i, a] of (corpo.anexos || []).entries()) {
        const b = deB64(a.dados || ''); if (b.length > 25 * 1048576) return ERR(400, `O anexo «${a.nome}» tem mais de 25 MB.`);
        const obj = 'msg-' + aleat(16); const partes = await guardarObjecto(obj, await cifrar(chave, b));
        anexos.push({ nome: String(a.nome || 'anexo-' + (i + 1)).replace(/[\\/:*?"<>|]/g, '_'), tipo: a.tipo || mimeDe(a.nome || ''), tam: b.length, expira, obj, partes });
      }
      S.cols.mensagens = S.cols.mensagens || {};
      S.cols.mensagens[id] = { id, de: S.sess.login, anexos, deNome: S.sess.nome, para, todos: !!corpo.todos, orientacao: !!corpo.orientacao && S.sess.perfil === 'Administrador', resposta: corpo.resposta || '', quando: t, cif: b64(cif), chaves, lidas: { [S.sess.login]: t }, criadoEm: t, actualizadoEm: t };
      await persistir('mensagens'); alterou();
      return R200({ ok: true, id, semChave });
    }
    if (cam === '/api/mensagens/lidas' && met === 'POST') {
      let n = 0; (corpo.ids || []).forEach(id => { const d0 = (S.cols.mensagens || {})[id]; if (!d0 || !destinatarioMsg(d0) || (d0.lidas || {})[S.sess.login]) return; const d = structuredClone(d0); d.lidas = Object.assign({}, d.lidas, { [S.sess.login]: agora() }); d.actualizadoEm = agora(); S.cols.mensagens[id] = d; n++; });
      if (n) { await persistir('mensagens'); alterou(); }
      return R200({ ok: true, n });
    }
    const mr = cam.match(/^\/api\/mensagens\/([^/]+)\/rasto$/); // 2.14 – G4: remover o rasto de uma mensagem apagada
    if (mr && met === 'POST') {
      const d0 = (S.cols.mensagens || {})[mr[1]];
      if (!d0 || d0.de !== S.sess.login) return ERR(403, 'Só pode remover o rasto das suas mensagens.');
      if (!d0.apagada) return ERR(409, 'Apague primeiro a mensagem para todos.');
      const t = agora(); S.cols.mensagens[d0.id] = Object.assign(structuredClone(d0), { rastoRemovido: true, rastoRemovidoEm: t, actualizadoEm: t });
      await persistir('mensagens'); alterou(); auditar('remover rasto de mensagem', 'mensagens', d0.id, 'Rasto da mensagem apagada removido pelo autor'); return R200({ ok: true });
    }
    const me = cam.match(/^\/api\/mensagens\/([^/]+)\/(editar|apagar)$/);
    if (me && met === 'POST') {
      const d0 = (S.cols.mensagens || {})[me[1]];
      if (!d0 || d0.de !== S.sess.login || d0.apagada) return ERR(403, me[2] === 'editar' ? 'Só pode editar as suas mensagens.' : 'Só pode apagar as suas mensagens.');
      const d = structuredClone(d0); const t = agora();
      if (me[2] === 'apagar') Object.assign(d, { apagada: true, cif: '', chaves: {}, anexos: [], apagadaEm: t, actualizadoEm: t });
      else {
        if (Date.now() - new Date(d.quando).getTime() > 15 * 60000) return ERR(400, 'Só se pode editar nos primeiros 15 minutos depois de enviar.');
        const novo = String(corpo.texto || '').trim(); if (!novo) return ERR(400, 'Escreva o novo texto.');
        const k = await chaveDaMsg(d); let c = {}; try { c = JSON.parse(dec.decode(await decifrar(k, deB64(d.cif)))); } catch (e) { }
        c.texto = novo; d.cif = b64(await cifrar(k, enc.encode(JSON.stringify(c)))); d.editadaEm = t; d.actualizadoEm = t;
      }
      S.cols.mensagens[d.id] = d; await persistir('mensagens'); alterou(); auditar(me[2] === 'apagar' ? 'apagar mensagem' : 'editar mensagem', 'mensagens', d.id, me[2] === 'apagar' ? 'Mensagem apagada pelo autor' : 'Mensagem editada pelo autor');
      return R200({ ok: true });
    }
    return null;
  };

  /* ---------------- regras (iguais às do programa) ---------------- */
  const temAcesso = a => !!S.sess && (S.sess.maximo || (S.sess.acessos.includes(a) && !(S.sess.acessosAte && S.sess.acessosAte[a] && new Date().toISOString().slice(0, 10) > String(S.sess.acessosAte[a]).slice(0, 10)))); // 2.15.2 (4.1): acesso temporário
  const colVisivel = col => {
    if (col === 'utilizadores') return S.sess.perfil === 'Administrador';
    if (col === 'mensagens') return false;
    if (col === 'previdencia') return temAcesso('previdencia') || temAcesso('confidencial');
    if (col === 'remuneracoes') return temAcesso('remuneracoes');
    if (S.sess.perfil === 'Consulta' && ['avaliacoes', 'requisicoes', 'excepcoes', 'processos', 'relatorios'].includes(col)) return false;
    return true;
  };
  const acessoDoc = (col, d) => col === 'remuneracoes' ? 'remuneracoes' : col === 'previdencia' ? (d.confidencial === true ? 'confidencial' : 'previdencia') : col === 'anexos' ? (RESERVADAS[d.categoria] || '') : '';
  const docVisivel = (col, d) => { if (col === 'sugestoes' && !S.sess.maximo) return d.criadoPor === S.sess.login; /* 2.15.2 (4.4) */ const a = acessoDoc(col, d); return a ? temAcesso(a) : true; };
  const redigir = (col, d, perfil) => {
    if (col === 'utilizadores') { const o = Object.assign({}, d); ['hash', 'salt', 'chavePrivCif', 'salMsg'].forEach(k => delete o[k]); return o; }
    if (perfil === 'Consulta' && col === 'funcionarios') { const o = Object.assign({}, d); SENSIVEIS.forEach(k => delete o[k]); return o; }
    return d;
  };
  const redigirSessao = (col, d) => {
    const o = redigir(col, d, S.sess.perfil);
    if (col === 'ausencias' && SAUDE.includes(o.tipo) && !temAcesso('previdencia')) { const c = Object.assign({}, o); delete c.observacoes; delete c.documento; delete c.motivo; c.tipo = 'Licença (motivo reservado)'; c.reservado = true; return c; }
    return o;
  };
  const publicUser = u => { const o = redigir('utilizadores', u); if (o.mudarSenha === true && o.senhaDefinidaPor !== 'administrador') o.mudarSenha = false; return o; };
  const podeEscrever = col => {
    if (col === 'mensagens' || NAO_WEB.includes(col)) return false;
    switch (S.sess.perfil) { case 'Administrador': return true; /* 2.14.3 (69): os limites por dentro (Administradores e acessos reservados só para o máximo) estão em gerirContas */ case 'Técnico Sénior': case 'Técnico de RH': return col !== 'utilizadores'; case 'Consulta': return col === 'sugestoes'; }
    return false;
  };
  const cfgSessao = () => {
    const c = JSON.parse(JSON.stringify(S.cfg || {})), integ = c.integracao || {};
    const o = { embutida: true, web: true, activo: true, sincronizar: true };
    ['modoSync', 'copiaAutomatica'].forEach(k => { if (integ[k] != null) o[k] = integ[k]; });
    c.integracao = o; return c;
  };
  const resumoDoc = (col, d) => d.nome || d.titulo || d.tipo || d.utilizador || d.id;
  const diff = (old, nw) => { const out = []; new Set([...Object.keys(old || {}), ...Object.keys(nw || {})]).forEach(k => { if (['revGravacao', 'actualizadoEm', 'actualizadoPor', 'criadoEm', 'criadoPor', 'hash', 'salt'].includes(k)) return; const a = old[k], b = nw[k]; if (goJSON(a == null ? null : a) !== goJSON(b == null ? null : b)) out.push({ campo: k, antes: a == null ? '' : a, depois: b == null ? '' : b }); }); return out; };
  const auditar = (accao, col, id, resumo, alt) => {
    const rec = { data: agora(), utilizador: S.sess ? S.sess.login : '', accao, colecao: col, id, resumo, computador: (() => { try { return descreverNavegador().nome + ' (versão Web)'; } catch (e) { return 'Navegador (versão Web)'; } })() };
    if (alt && alt.length) rec.alteracoes = alt;
    S.aud.push(rec); if (S.aud.length > 5000) S.aud = S.aud.slice(-5000);
    guardarCifrado('aud', S.aud).catch(() => { });
  };
  const validar = (col, d) => {
    for (const k of (OBRIG[col] || [])) if (d[k] == null || String(d[k]) === '') throw new Error(`o campo «${k}» é obrigatório`);
    for (const [k, v] of Object.entries(d)) {
      if (typeof v === 'string' && v.length > 20000) throw new Error(`o campo «${k}» é demasiado longo`);
      if (/^(data|dataNasc|dataIngresso|dataNomeacao|inicio|fim|ate|dataSaida|dataEntrada|validade)$/.test(k) && typeof v === 'string' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`data inválida em «${k}» (${v}); use o formato AAAA-MM-DD`);
    }
  };
  let temporizadorSync = null;
  // 2.14 – B1: cada alteração segue logo (2.14.1, pedido 51: cerca de 1 segundo, juntando gravações
  // seguidas; no máximo 20 s se continuarem a chegar)
  let primeiraPendente = 0;
  const alterou = () => {
    clearTimeout(temporizadorSync); if (!primeiraPendente) primeiraPendente = Date.now();
    const espera = Math.max(0, Math.min(1000, 20000 - (Date.now() - primeiraPendente)));
    temporizadorSync = setTimeout(() => { temporizadorSync = null; primeiraPendente = 0; if (!navigator.onLine) { S.semInternet = true; return; } sincronizar('alterações').then(() => { nuvemRespondeu(); }).catch(e => registarFalhaNuvem(e)); }, espera);
  };

  /* ---------------- 2.14.3 (69): contas na versão Web ----------------
     O Administrador autorizado cria contas, muda perfis e acessos, desactiva, repõe a palavra-passe,
     desbloqueia e termina sessões. Só o Administrador máximo trata de Administradores e de acessos
     reservados. Toda a acção sensível pede a confirmação da palavra-passe de quem faz e fica na
     Auditoria. A conta criada na Web recebe logo o envelope com o desenho do ponto 0 (só «su» e
     «it» fora da cifra) e entra sem esperar pelo programa. */
  const ITER_SENHA = 600000; // igual ao programa (auth.go › iteracoesSenha)
  const hmacBytes = async (chaveBytes, texto) => { const k = await crypto.subtle.importKey('raw', chaveBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(texto))); };
  const hashSenhaWeb = async senha => {
    if (typeof senha !== 'string' || senha.length < 8) throw new Error('a palavra-passe deve ter pelo menos 8 caracteres');
    const sal = crypto.getRandomValues(new Uint8Array(16));
    return { hash: hex(await pbkdf2(senha, sal, ITER_SENHA)), salt: hex(sal), iteracoes: ITER_SENHA };
  };
  const krDeConta = async u => {
    const acessos = Array.isArray(u.acessos) ? u.acessos : String(u.acessos || '').split(/[,;]\s*/).filter(Boolean);
    const contaTem = a => u.maximo === true || acessos.includes(a);
    const kr = {};
    /* 2.20.0 (6.2) – CAUSA das Remunerações em branco na Web: aqui S.chave é a chave GERAL (2.14.5, R-01),
       mas o programa deriva as chaves reservadas da chave-MESTRA (chaves_reservadas.go). A conta criada ou
       alterada na Web levava chaves erradas e não conseguia abrir as Remunerações. Agora passa-se a chave
       reservada que a sessão de quem edita já tem (se a tiver); sem ela, o programa completa o envelope. */
    const minha = nome => S.kr && S.kr[nome] ? b64(chaveBytes(S.kr[nome])) : null;
    if (contaTem('remuneracoes') && minha('remuneracoes')) kr.remuneracoes = minha('remuneracoes');
    if ((contaTem('previdencia') || contaTem('confidencial')) && minha('previdencia')) kr.previdencia = minha('previdencia');
    return Object.keys(kr).length ? kr : null;
  };
  /* envelope com o desenho do ponto 0: fora da cifra só o sal (su) e as iterações (it) da conta;
     a chave deriva do hash GUARDADO (que nunca sai do computador/navegador) com PBKDF2 310 000. */
  const envelopeWebDe = async (u, hashHex, iter) => {
    const salWeb = crypto.getRandomValues(new Uint8Array(16)), n = crypto.getRandomValues(new Uint8Array(12));
    const k = await pbkdf2(hashHex, salWeb, 310000);
    const kr = await krDeConta(u);
    // 2.14.5 (S-01/R-01): claro v4 – a chave GERAL (não a mestra) e uma credencial NOVA da conta.
    // A credencial não pode ser registada na nuvem pela Web (a tabela «contas-web-v1» é do
    // programa): a conta criada ou alterada aqui sincroniza após a primeira sincronização do
    // programa de computador, que re-publica o envelope com a credencial registada.
    const cs = b64(crypto.getRandomValues(new Uint8Array(32)));
    const kpAdministrador = S.kp && (u.perfil === 'Administrador') ? b64(S.kp) : undefined;
    const claro = goJSON({ url: S.lig.url, p: S.lig.p, kg: b64(S.chave), cs: cs, u: String(u.utilizador).toLowerCase(), v: 4, kr: kr || undefined, kp: kpAdministrador, ci: u.perfil === 'Administrador' ? (S.ci || undefined) : undefined });
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: n, additionalData: enc.encode('SGRH-WEB-1') }, await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt']), enc.encode(claro)));
    return { s: b64(salWeb), n: b64(n), c: b64(c), t: agora(), su: String(u.salt), it: iter, ver: 4 };
  };
  /* publica os envelopes novos/apagados na nuvem (objecto acesso-web-v1, como o programa);
     sem Internet fica pendente e segue na sincronização seguinte. */
  const envelopesPendentes = async () => (await lerCifrado('pend-env').catch(() => null)) || [];
  const publicarEnvelopes = async (novos) => {
    const pend = await envelopesPendentes();
    const todos = Object.assign({}, pend, novos || {});
    try {
      const o = await pedidoNuvem({ accao: 'obter', nome: 'acesso-web-v1' });
      let m = {}; try { m = JSON.parse(dec.decode(deB64(o.conteudo || ''))) || {}; } catch (e) { }
      for (const [id, e] of Object.entries(todos)) { if (!m[id] || (e.t || '') >= (m[id].t || '')) m[id] = e; }
      const conteudo = b64(enc.encode(JSON.stringify(m)));
      await pedidoNuvem({ accao: 'guardar', nome: 'acesso-web-v1', sha: await sha256hex(enc.encode(conteudo)), conteudo });
      await guardarCifrado('pend-env', {});
    } catch (e) {
      await guardarCifrado('pend-env', todos); // segue na próxima sincronização
    }
  };
  // no fim de cada sincronização, envia os envelopes que ficaram pendentes
  const sincEnvelopesPendentes = async () => { const p = await envelopesPendentes(); if (Object.keys(p).length) await publicarEnvelopes(null); };
  const confSenha = async corpo => {
    const senha = String((corpo || {}).confirmo || '');
    if (!senha) return false;
    return verificaSenha(S.cols.utilizadores[S.sess.uid], senha);
  };
  const gerirContas = async docs => {
    if (!S.sess.maximo && S.sess.perfil !== 'Administrador') return ERR(403, 'Só os Administradores gerem as contas de utilizador.');
    if (!(await confSenha(docs.length > 1 ? docs[0] : docs))) return ERR(403, 'Confirme com a sua palavra-passe para gerir contas (campo «confirmo»).');
    const novos = {}, saved = [];
    for (const d0 of docs) {
      const d = structuredClone(d0);
      delete d.confirmo;
      let old = d.id ? (S.cols.utilizadores || {})[d.id] : null;
      // só o Administrador máximo trata de Administradores e de acessos reservados (teste do pedido)
      if (!S.sess.maximo) {
        if ((d.perfil === 'Administrador' || (old && old.perfil === 'Administrador')) && !(old && d.perfil === old.perfil && d.maximo === old.maximo)) return ERR(403, 'Só o Administrador máximo cria ou muda contas de Administrador.');
        if ((d.acessos || []).length || (old && (old.acessos || []).length)) return ERR(403, 'Só o Administrador máximo dá ou retira acessos reservados (Previdência Social, Saúde, Remunerações).');
        if (d.maximo === true || (old && old.maximo === true)) return ERR(403, 'Só o Administrador máximo muda o nível máximo de Administrador.');
      }
      if (d.utilizador != null) d.utilizador = String(d.utilizador).toLowerCase().trim();
      if (old && old.maximo === true && d.maximo !== true && Object.values(S.cols.utilizadores).filter(u => u.maximo === true).length <= 1) return ERR(400, 'Tem de existir pelo menos um Administrador máximo.');
      if (!old && Object.values(S.cols.utilizadores || {}).some(u => String(u.utilizador).toLowerCase() === d.utilizador)) return ERR(409, 'Já existe uma conta com esse nome de utilizador.');
      if (d.senha) {
        const h = await hashSenhaWeb(d.senha);
        d.hash = h.hash; d.salt = h.salt; d.iteracoes = h.iteracoes; d.mudarSenha = true; d.senhaDefinidaPor = 'administrador';
      } else if (old) {
        ['hash', 'salt', 'iteracoes', 'mudarSenha', 'senhaDefinidaPor', 'prefs', 'chavePub', 'chavePrivCif', 'salMsg', 'foto', 'ultimoAcesso'].forEach(k => { if (d[k] == null && old[k] != null) d[k] = old[k]; });
      } else return ERR(400, 'Defina uma palavra-passe inicial.');
      delete d.senha;
      // conta nova: par de chaves das mensagens (X25519), trancado com a palavra-passe inicial
      if (!old && d.chavePrivCif == null) {
        const kp = await crypto.subtle.generateKey({ name: 'X25519' }, true, ['deriveBits']);
        const priv = deB64url((await crypto.subtle.exportKey('jwk', kp.privateKey)).d);
        const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
        const sal = crypto.getRandomValues(new Uint8Array(16));
        d.chavePub = b64(pub); d.salMsg = b64(sal); d.chavePrivCif = b64(await cifrar(await pbkdf2(d0.senha || '', sal, 120000), priv));
      }
      if (!d.id) d.id = novoID(PREFIXO.utilizadores);
      if (!old) { d.criadoEm = agora(); d.criadoPor = S.sess.login; }
      d.actualizadoEm = agora(); d.actualizadoPor = S.sess.login;
      const alt = old ? diff(old, d) : null;
      S.cols.utilizadores[d.id] = d; saved.push(redigir('utilizadores', d, S.sess.perfil));
      // envelope com o desenho do ponto 0: a conta criada (ou com a palavra-passe reposta) entra logo
      novos[await idWeb(d.utilizador)] = d.activo === false ? { t: agora(), x: 1 } : await envelopeWebDe(d, d.hash, d.iteracoes || 600000);
      auditar(old ? 'editar' : 'criar', 'utilizadores', d.id, (old ? 'Alterou a conta ' : 'Criou a conta (versão Web) ') + d.utilizador + ' (' + d.perfil + (d.activo === false ? ', desactivada' : '') + ')', alt);
    }
    await persistir('utilizadores'); alterou(); await publicarEnvelopes(novos);
    return R200(Array.isArray(corpo) ? saved : saved[0]);
  };
  const R200 = o => [200, o];
  const ERR = (st, m) => [st, { erro: m }];
  /* 2.13 – anexar documentos ao processo digital também na versão Web (o ficheiro vai logo cifrado para a nuvem;
     o computador recebe-o na próxima sincronização). As imagens grandes são comprimidas aqui; o original segue à parte. */
  const EXT_OK = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'doc', 'docx', 'xls', 'xlsx', 'odt', 'ods', 'txt', 'rtf'];
  const PROVA = ['Bilhete de Identidade', 'NUIT', 'Certificado de habilitações', 'Despacho / título de provimento', 'Visto do TA', 'Recibo de salário', 'Certificado de formação', 'Atestado médico'];
  const comprimirNoNavegador = async (u8, categoria) => {
    let bmp; try { bmp = await createImageBitmap(new Blob([u8])); } catch (e) { return null; }
    if (!bmp.width || !bmp.height || bmp.width * bmp.height > 60e6) return null;
    const lim = categoria === 'Fotografia' ? 1200 : PROVA.includes(categoria) ? 3508 : 2339, q = PROVA.includes(categoria) ? 0.9 : 0.82;
    let w = bmp.width, h = bmp.height; if (w > lim || h > lim) { if (w >= h) { h = Math.round(h * lim / w); w = lim; } else { w = Math.round(w * lim / h); h = lim; } }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.imageSmoothingQuality = 'high'; cx.drawImage(bmp, 0, 0, w, h);
    const b = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', q)); if (!b) return null;
    const out = new Uint8Array(await b.arrayBuffer()); return out.length <= u8.length * 0.8 ? out : null;
  };
  const anexarWeb = async (fid, fd) => {
    if (!podeEscrever('anexos')) return ERR(403, 'O seu perfil não permite anexar documentos.');
    if (!(S.cols.funcionarios || {})[fid]) return ERR(404, 'Funcionário inexistente');
    const f = fd && fd.get('ficheiro'); if (!f || !f.size) return ERR(400, 'Nenhum ficheiro recebido');
    if (f.size > 40 * 1048576) return ERR(400, 'Ficheiro demasiado grande (máximo 40 MB).');
    const ext = (String(f.name).split('.').pop() || '').toLowerCase(); if (!EXT_OK.includes(ext)) return ERR(400, 'Tipo de ficheiro não permitido (.' + ext + '). Use PDF, imagem, Word, Excel ou texto.');
    const categoria = String(fd.get('categoria') || 'Outro');
    if (categoria === 'Fotografia' && !['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return ERR(400, 'A fotografia deve ser JPG, PNG ou WEBP.');
    if (RESERVADAS[categoria] && !temAcesso(RESERVADAS[categoria])) return ERR(403, 'Não tem acesso a esta categoria reservada.');
    if (!S.lig || !S.chave) return ERR(409, 'A versão Web não está ligada à nuvem.');
    const nomeOrig = String(f.name).replace(/[^A-Za-z0-9À-ÿ._\- ()]+/g, '_').slice(-160);
    let claro = new Uint8Array(await f.arrayBuffer()), fisico = aleat(16) + '.' + ext;
    const d = { id: novoID('AX'), funcionarioId: fid, nomeOriginal: nomeOrig, nomeEnviado: nomeOrig, categoria, descricao: String(fd.get('descricao') || ''), ano: String(fd.get('ano') || ''), criadoEm: agora(), criadoPor: S.sess.login, origem: 'versão Web' };
    // 2.14.1 (pedido 31): nome de apresentação do documento («Guardar como»)
    if (String(fd.get('nome') || '').trim()) d.nome = String(fd.get('nome')).trim();
    if (['jpg', 'jpeg', 'png'].includes(ext) && claro.length > 350 * 1024) {
      const comp = await comprimirNoNavegador(claro, categoria);
      if (comp) {
        const shaO = await sha256hex(claro);
        try { d.originalNuvem = await guardarObjecto('orig-' + shaO.slice(0, 32), claro); } catch (e) { /* fica só a versão comprimida */ }
        Object.assign(d, { comprimido: true, tamanhoOriginal: claro.length, sha256Original: shaO, mimeOriginal: mimeDe(nomeOrig) });
        if (PROVA.includes(categoria)) d.qualidade = 'probatória (300 ppp)';
        if (ext === 'png') d.nomeOriginal = nomeOrig.replace(/\.png$/i, '.jpg');
        claro = comp; fisico = fisico.replace(/\.[a-z]+$/, '.jpg');
      }
    }
    const k = 'anexos/' + fid + '/' + fisico, sha = await sha256hex(claro), obj = aleat(16);
    let partes; try { partes = await guardarObjecto(obj, claro); } catch (e) { return ERR(502, 'O ficheiro não chegou à nuvem: ' + e.message); }
    const pend = (await lerCifrado('pend-fich').catch(() => null)) || []; pend.push({ k, sha, obj, partes, tam: claro.length, mod: agora() }); await guardarCifrado('pend-fich', pend);
    cifrar(S.chave, claro).then(c => idbSet(kNS('fx:' + sha), c)).catch(() => { });
    Object.assign(d, { ficheiro: fid + '/' + fisico, tamanho: claro.length, sha256: sha, mime: mimeDe(fisico) });
    S.cols.anexos = S.cols.anexos || {}; S.cols.anexos[d.id] = d; await persistir('anexos');
    if (categoria === 'Fotografia') { const fu = Object.assign({}, S.cols.funcionarios[fid], { foto: d.ficheiro, actualizadoEm: agora(), actualizadoPor: S.sess.login }); S.cols.funcionarios[fid] = fu; await persistir('funcionarios'); }
    auditar('anexar', 'anexos', d.id, nomeOrig + ' → ' + fid); alterou();
    return R200(d);
  };
  // 2.14 – B8: reciclagem comum (este navegador + o que os outros aparelhos enviaram), sem os que já voltaram a existir
  const reciclagemComum = async () => {
    const lim = R.dataISODeslocada(-30);
    const proprios = (await lerCifrado('reciclagem').catch(() => null)) || [];
    const remotos = (await lerCifrado('recic-remota').catch(() => null)) || {};
    const todos = proprios.concat(...Object.values(remotos).map(x => x.linhas || [])), vistos = new Set();
    return todos.filter(x => { if (!x || !x.registo || String(x.data) < lim) return false; const k = x.colecao + '|' + x.registo.id + '|' + x.data; if (vistos.has(k)) return false; vistos.add(k); return !(S.cols[x.colecao] || {})[x.registo.id]; }).sort((a, b) => String(a.data) < String(b.data) ? -1 : 1);
  };
  const SO_EXE = 'Esta função ainda só existe no programa do computador (versão Web – primeira etapa).';
  const rotas = async (met, cam, q, corpo) => {
    await pronto();
    // pedidos sem sessão
    if (cam === '/api/estado') {
      let inst = {}; try { inst = JSON.parse(localStorage.getItem('sgrh-web-inst') || '{}'); } catch (e) { }
      const eu = S.sess ? S.cols.utilizadores[S.sess.uid] : null;
      const o = { assinatura: 'SGRH-Maravia', versao: W.versao || (window.R && R.versao) || '', configurado: true, web: true, eu: eu ? publicUser(eu) : null, instituicao: (S.sess ? S.cfg.instituicao : inst.instituicao) || null, temaPadrao: (S.sess ? S.cfg.temaPadrao : inst.temaPadrao) || null, https: location.protocol === 'https:', pastaEmUso: null };
      if (S.sess) { o.funcionarios = Object.keys(S.cols.funcionarios).length; o.bloqueada = S.sess.bloqueada; o.modoRede = false; }
      return R200(o);
    }
    if (cam === '/api/novo/estado') return R200({ embutida: true, web: true });
    if (cam === '/api/entrar' || cam === '/api/novo/entrar') return entrar(corpo.utilizador, corpo.senha);
    // 2.16.1: entrada automática – só «sim/não», sem contar falhas, com limite de 15 perguntas em 5 minutos
    if (cam === '/api/senha-confere' || cam === '/api/desbloquear/confere') {
      const ag = Date.now(); S._confere = (S._confere || []).filter(t => ag - t < 300000);
      const senha = String((corpo || {}).senha || ''); if (senha.length < 4 || S._confere.length >= 15) return R200({ ok: false, limite: S._confere.length >= 15 });
      S._confere.push(ag);
      try {
        if (cam === '/api/desbloquear/confere') { const u = S.sess && S.cols.utilizadores[S.sess.uid]; return R200({ ok: !!(u && await verificaSenha(u, senha)) }); }
        const login = String((corpo || {}).utilizador || '').trim().toLowerCase(); if (!login) return R200({ ok: false });
        const envs = await obterEnvelopes(false); const id = await idWeb(login); const p = envs[id] ? await abrirEnvelope(envs[id], senha) : null;
        return R200({ ok: !!(p && p.u === login) });
      } catch (e) { return R200({ ok: false }); }
    }
    // 2.15.2 (4.5): entrar com Google neste aparelho (versão Web). O bloco cifrado vem da nuvem só com
    // um token Google válido; a chave que o abre nunca sai deste navegador (IndexedDB, não exportável).
    if (cam === '/api/google/estado') { let l = null; try { l = JSON.parse(localStorage.getItem('sgrh-google') || 'null'); } catch (e) { } return R200({ disponivel: !!W.g, cliente: W.g || '', ligado: l }); }
    // 2.18.0: «Esqueceu a palavra-passe?» na Web – o pedido segue pelo script da nuvem para o e-mail de notificações
    if (cam === '/api/senha/esqueci' && met === 'POST') {
      const u = urlServico(); if (!u) return ERR(503, 'O endereço da nuvem não está disponível. Fale directamente com a Repartição de Recursos Humanos.');
      const c = corpo || {};
      let o; try { const r = await fetchOriginal(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accao: 'senha_pedido', utilizador: String(c.utilizador || '').trim(), motivo: String(c.nota || c.motivo || '').trim(), contacto: String(c.contacto || '').trim() }) }); o = await r.json(); } catch (e) { return ERR(503, 'Sem ligação à nuvem. Verifique a Internet e tente de novo.'); }
      if (!o || !o.ok) return ERR(400, (o && o.erro) || 'O pedido não seguiu.');
      return R200({ ok: true, mensagem: o.mensagem });
    }
    if (cam === '/api/google/entrar' && met === 'POST') {
      const dev = localStorage.getItem('sgrh-google-dev'), wk = await idbGet('g-wrap');
      if (!W.g || !dev || !wk) return ERR(409, 'Este aparelho ainda não está ligado a uma conta Google. Entre com a palavra-passe e ligue-o em «O Meu Perfil».');
      const u = urlServico(); if (!u) return ERR(503, 'O endereço da nuvem não está disponível.');
      let o; try { const r = await fetchOriginal(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accao: 'google_entrar', token: String((corpo || {}).token || ''), dev }) }); o = await r.json(); } catch (e) { return ERR(502, 'Sem ligação à nuvem.'); }
      if (!o || !o.ok) return ERR(403, (o && o.erro) ? 'A nuvem recusou: ' + o.erro + '.' : 'A nuvem recusou a entrada com Google (actualize o script para a versão ' + W.versao + ').');
      let c; try { const b = deB64(o.blob); c = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, wk, b.subarray(12)))); } catch (e) { return ERR(409, 'Não foi possível abrir a ligação deste aparelho. Entre com a palavra-passe e ligue de novo a conta Google.'); }
      const res = await entrar(c.u, c.s);
      if (res[0] === 401) { localStorage.removeItem('sgrh-google'); return ERR(409, 'A palavra-passe mudou desde que ligou a conta Google. Entre com a palavra-passe e ligue de novo.'); }
      if (res[0] === 200) auditar('entrar', 'sessao', '', 'Entrada com Google (' + (o.email || '') + ') neste navegador');
      return res;
    }
    if (cam === '/api/pulso' || cam === '/api/beat' || cam === '/api/sync/actividade') return R200({ ok: true });
    if (cam === '/api/acesso/info') return R200({ web: true });
    // 2.14.8: o login com Google é do programa do computador. Sem esta resposta, a chamada que o
    // ecrã de entrada fazia caía no 401 genérico e re-desenhava a entrada em cadeia (loop infinito).
    if (cam === '/api/google/config') return R200({ activo: false, web: true });
    if (cam === '/api/sair' || cam === '/api/encerrar') { if (S.sess) auditar('sair', 'sessao', '', 'Saída do sistema (versão Web)'); S.sess = null; S.msgPriv = null; S._msgKey = null; sessionStorage.removeItem('sgrh-web-sessao'); idbDel('chave-sessao').catch(() => { }); if (S.aud.length) sincronizar('saída').catch(() => { }); return R200({ ok: true }); }
    if (!S.sess) return ERR(401, 'Sessão expirada. Entre novamente.');
    if (S.sess.bloqueada && cam !== '/api/desbloquear' && cam !== '/api/eu') return ERR(423, 'Sessão bloqueada. Introduza a palavra-passe para continuar.');
    let m;
    if (cam === '/api/tudo') {
      const out = {};
      COLECOES.forEach(c => { out[c] = !colVisivel(c) ? [] : Object.values(S.cols[c] || {}).filter(d => !(c === 'anexos' && S.sess.perfil === 'Consulta' && d.categoria !== 'Fotografia') && docVisivel(c, d)).map(d => redigirSessao(c, d)); });
      out.configuracao = cfgSessao(); out.perfil = S.sess.perfil;
      // 2.17.0 (auditoria V-03): a entrega de dados de Saúde na carga completa fica na Auditoria (só contagens)
      const nSaude = (out.previdencia || []).filter(d => d.confidencial === true).length + (out.ausencias || []).filter(d => SAUDE.includes(String(d.tipo || '')) && !d.reservado).length;
      if (nSaude) { try { auditar('consultar', 'saude', '', 'Consulta aos dados de Saúde na carga completa (' + nSaude + ' registos visíveis)'); } catch (e) { } }
      return R200(out);
    }
    if ((m = cam.match(/^\/api\/col\/([A-Za-z]+)$/))) {
      const col = m[1]; if (!PREFIXO[col]) return ERR(404, 'Colecção desconhecida');
      if (met === 'GET') { if (!colVisivel(col)) return ERR(403, 'Sem permissão'); return R200(Object.values(S.cols[col] || {}).filter(d => docVisivel(col, d)).map(d => redigirSessao(col, d)).sort((a, b) => String(a.id) < String(b.id) ? -1 : 1)); }
      if (!podeEscrever(col)) return ERR(403, 'O seu perfil não permite alterar estes dados.');
      const docs = Array.isArray(corpo) ? corpo : [corpo];
      if (col === 'utilizadores') return await gerirContas(docs); // 2.14.3 (69): gestão de contas na Web
      const anteriores = {}, regs = [], saved = [];
      S.cols[col] = S.cols[col] || {};
      try {
        docs.forEach((d, i) => {
          let id = d.id ? String(d.id) : ''; if (id && !/^[A-Za-z0-9_\-]{1,64}$/.test(id)) throw new Error(`Registo ${i + 1}: identificador inválido`);
          const a = acessoDoc(col, d); if ((col === 'previdencia' && !(temAcesso('previdencia') || temAcesso('confidencial'))) || (a && !temAcesso(a))) { const e = new Error('Não tem acesso a esta informação reservada (Previdência Social, Saúde ou Remunerações).'); e.st = 403; throw e; }
          const old = id ? S.cols[col][id] : null;
          if (col === 'sugestoes' && S.sess.perfil === 'Consulta' && old && old.criadoPor !== S.sess.login) { const e = new Error('Só pode alterar as suas próprias sugestões.'); e.st = 403; throw e; }
          if (!id) { id = novoID(PREFIXO[col]); d.id = id; }
          if (old) { ['criadoEm', 'criadoPor'].forEach(k => { if (old[k] != null) d[k] = old[k]; }); } else { d.criadoEm = agora(); d.criadoPor = S.sess.login; }
          d.actualizadoEm = agora(); d.actualizadoPor = S.sess.login;
          if (old && (col === 'relatorios' || col === 'documentos')) { const ant = Object.assign({}, old); delete ant.versoes; d.versoes = (old.versoes || []).concat([{ quando: old.actualizadoEm, por: old.actualizadoPor, doc: ant }]).slice(-20); }
          validar(col, d);
          if (old && !(id in anteriores)) anteriores[id] = old;
          regs.push([old ? 'actualizar' : 'criar', id, d, old ? diff(old, d) : null]);
          S.cols[col][id] = d; saved.push(redigir(col, d, S.sess.perfil));
        });
      } catch (e) {
        regs.forEach(([ac, id]) => { if (ac === 'criar') delete S.cols[col][id]; });
        Object.entries(anteriores).forEach(([id, d]) => { S.cols[col][id] = d; });
        return ERR(e.st || 400, e.message);
      }
      await persistir(col);
      if (regs.length <= 5) regs.forEach(([ac, id, d, alt]) => { if (ac === 'criar' || (alt && alt.length)) auditar(ac, col, id, resumoDoc(col, d), alt); });
      else auditar('gravar em lote', col, '', `${regs.length} registos gravados`);
      alterou();
      return R200(Array.isArray(corpo) ? saved : saved[0]);
    }
    if (cam === '/api/reciclagem') { const g = S.sess.perfil === 'Administrador'; /* 2.15.2 (4.2): só os Administradores vêem tudo */ const lx = await reciclagemComum(); return R200(lx.filter(x => (g || x.utilizador === S.sess.login) && x.colecao !== 'utilizadores' && docVisivel(x.colecao, x.registo)).reverse().map(x => ({ data: x.data, utilizador: x.utilizador, colecao: x.colecao, id: x.registo.id, resumo: resumoDoc(x.colecao, x.registo) }))); }
    /* 2.14.8 (revisão): ver o conteúdo completo de um registo da reciclagem (o «olho») — a rota
       faltava na Web e o botão respondia sempre «Não foi possível obter o conteúdo deste registo». */
    if (cam === '/api/reciclagem/detalhe' && met === 'POST') {
      const g = S.sess.perfil === 'Administrador';
      const lx = await reciclagemComum();
      const e = lx.find(x => x.colecao === (corpo || {}).colecao && x.registo.id === (corpo || {}).id && (!(corpo || {}).data || x.data === corpo.data));
      if (!e) return ERR(404, 'Registo não encontrado na reciclagem deste navegador.');
      if (!g && e.utilizador !== S.sess.login) return ERR(403, 'Só quem eliminou (ou o Administrador) vê o conteúdo.');
      if (!docVisivel(e.colecao, e.registo)) return ERR(403, 'Sem acesso a esta informação reservada.');
      return R200({ colecao: e.colecao, id: e.registo.id, data: e.data, registo: redigirSessao(e.colecao, e.registo) });
    }
    if (cam === '/api/reciclagem/repor' && met === 'POST') {
      const lx = await reciclagemComum(); const e = lx.find(x => x.colecao === corpo.colecao && x.registo.id === corpo.id && (!corpo.data || x.data === corpo.data));
      if (!e) return ERR(404, 'Registo não encontrado na reciclagem deste navegador.'); if (!podeEscrever(e.colecao)) return ERR(403, 'Não pode repor este registo.');
      if ((S.cols[e.colecao] || {})[e.registo.id]) return ERR(409, 'Já existe um registo com este identificador.');
      const d = Object.assign({}, e.registo, { actualizadoEm: agora(), actualizadoPor: S.sess.login }); S.cols[e.colecao][d.id] = d; await persistir(e.colecao); auditar('repor', e.colecao, d.id, 'Reposto da reciclagem: ' + resumoDoc(e.colecao, d)); alterou();
      return R200({ ok: true });
    }
    if ((m = cam.match(/^\/api\/col\/([A-Za-z]+)\/([A-Za-z0-9_\-]+)$/)) && met === 'DELETE') {
      const [, col, id] = m;
      if (!PREFIXO[col]) return ERR(404, 'Colecção desconhecida');
      if (!podeEscrever(col)) return ERR(403, 'O seu perfil não permite eliminar dados.');
      const gestor = S.sess.perfil === 'Administrador' || S.sess.perfil === 'Técnico Sénior';
      if ((col === 'utilizadores' && S.sess.perfil !== 'Administrador') || (['funcionarios', 'unidades'].includes(col) && !gestor)) return ERR(403, 'Só o Administrador pode eliminar este tipo de registo.');
      if (col === 'utilizadores') {
        // 2.14.3 (69): eliminar contas na Web, só o Administrador máximo e com confirmação
        if (!S.sess.maximo) return ERR(403, 'Só o Administrador máximo elimina contas.');
        if (!(await confSenha(corpo))) return ERR(403, 'Confirme com a sua palavra-passe para eliminar contas.');
      }
      const old = (S.cols[col] || {})[id]; if (!old) return ERR(404, 'Registo não encontrado');
      if (col === 'sugestoes' && S.sess.perfil === 'Consulta' && old.criadoPor !== S.sess.login) return ERR(403, 'Só pode eliminar as suas próprias sugestões.');
      if ((col === 'relatorios' || col === 'documentos') && !gestor && old.criadoPor !== S.sess.login) return ERR(403, 'Só quem criou este documento, o Administrador ou o Técnico Sénior o podem eliminar.');
      if (col === 'funcionarios') for (const c of ['movimentos', 'avaliacoes', 'ausencias', 'formacoes']) if (Object.values(S.cols[c] || {}).some(d => d.funcionarioId === id)) return ERR(409, `Este funcionário tem registos associados (${c}). Registe a saída como movimento em vez de eliminar a ficha.`);
      delete S.cols[col][id]; await persistir(col);
      try { const lx = (await lerCifrado('reciclagem').catch(() => null)) || []; lx.push({ data: agora(), utilizador: S.sess.login, colecao: col, registo: old }); const lim = R.dataISODeslocada(-30) + 'T00:00:00'; await guardarCifrado('reciclagem', lx.filter(x => x.data >= lim)); } catch (e) { }
      auditar('eliminar', col, id, resumoDoc(col, old)); alterou();
      return R200({ ok: true });
    }
    if (cam === '/api/configuracao') {
      if (met === 'GET') return R200(cfgSessao());
      if (S.sess.perfil !== 'Administrador') return ERR(403, 'Apenas o Administrador pode alterar a configuração.');
      const integ = S.cfg.integracao, ant = S.cfg; S.cfg = Object.assign({}, corpo); delete S.cfg._blocos; S.cfg.integracao = integ; ['google', 'portal'].forEach(k => { if (ant[k] !== undefined) S.cfg[k] = ant[k]; else delete S.cfg[k]; }); ['contactos', 'seriesDoc'].forEach(k => { if (!(k in (corpo || {})) && ant[k] !== undefined) S.cfg[k] = ant[k]; }); /* 2.16.1: Google e Portal só mudam no programa; blocos ausentes não se apagam */
      await guardarCifrado('cfg', S.cfg); auditar('configurar', 'configuracao', '', 'Configuração alterada (versão Web)'); alterou();
      return R200(cfgSessao());
    }
    if (cam === '/api/eu/preferencias' || cam === '/api/eu') {
      const u0 = S.cols.utilizadores[S.sess.uid]; if (!u0) return ERR(400, 'Utilizador inexistente.');
      const u = structuredClone(u0); S.cols.utilizadores[S.sess.uid] = u;
      if (cam === '/api/eu/preferencias') { const perm = ['fundoChat', 'visita', 'tema', 'letra', 'densidade', 'animacoes', 'inicio', 'som', 'destaque', 'formatoData', 'formacao', 'formacaoRH', 'novidadesVistas', 'versaoVista', 'notifLidas', 'somTipo', 'somVolume']; u.prefs = Object.assign({}, u.prefs || {}); Object.entries(corpo || {}).forEach(([k, v]) => { if (perm.includes(k)) u.prefs[k] = v; }); }
      else ['nome', 'email', 'telefone', 'cargo', 'tema'].forEach(k => { if (corpo && corpo[k] !== undefined) u[k] = corpo[k]; });
      u.actualizadoEm = agora(); await persistir('utilizadores'); alterou();
      return R200(cam === '/api/eu' ? publicUser(u) : { ok: true, prefs: u.prefs || {} });
    }
    if (cam === '/api/bloquear') { S.sess.bloqueada = true; await guardarSessao(); auditar('bloquear', 'sessao', '', 'Sessão bloqueada'); return R200({ ok: true }); }
    if (cam === '/api/google/ligar' && met === 'POST') {
      if (!W.g) return ERR(409, 'A entrada com Google não está activa nesta instituição.');
      const u = S.cols.utilizadores[S.sess.uid];
      if (!(await verificaSenha(u, (corpo || {}).senha || ''))) return ERR(403, 'Palavra-passe incorrecta.');
      let wk = await idbGet('g-wrap'); if (!wk) { wk = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await idbSet('g-wrap', wk); }
      let dev = localStorage.getItem('sgrh-google-dev'); if (!/^[0-9a-f]{32}$/.test(dev || '')) { dev = aleat(16); localStorage.setItem('sgrh-google-dev', dev); }
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wk, enc.encode(JSON.stringify({ u: S.sess.login, s: corpo.senha }))));
      const bl = new Uint8Array(12 + ct.length); bl.set(iv); bl.set(ct, 12);
      let o; try { o = await pedidoNuvem({ accao: 'google_ligar', nome: 'google', token: String(corpo.token || ''), dev, blob: b64(bl), cliente: W.g }); } catch (e) { return ERR(502, e.message); }
      if (!o || !o.ok) return ERR(409, 'A nuvem recusou: ' + ((o && o.erro) || 'actualize o script para a versão ' + W.versao) + '.');
      localStorage.setItem('sgrh-google', JSON.stringify({ login: S.sess.login, email: o.email || '' }));
      auditar('actualizar', 'sessao', '', 'Ligou a conta Google ' + (o.email || '') + ' à entrada neste navegador');
      return R200({ ok: true, email: o.email || '' });
    }
    if (cam === '/api/google/desligar' && met === 'POST') {
      try { await pedidoNuvem({ accao: 'google_desligar', nome: 'google' }); } catch (e) { }
      localStorage.removeItem('sgrh-google'); try { await idbSet('g-wrap', null); } catch (e) { }
      auditar('actualizar', 'sessao', '', 'Retirou a entrada com Google');
      return R200({ ok: true });
    }
    // 2.15.2 (4.5): PIN de desbloqueio deste navegador (só desbloqueia a sessão já aberta; fica neste aparelho)
    if (cam === '/api/eu/pin') {
      const k = 'sgrh-web-pin-' + S.sess.uid; let pg = null; try { pg = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { }
      if (met === 'GET') return R200({ temPin: !!pg });
      const u = S.cols.utilizadores[S.sess.uid];
      if (!(await verificaSenha(u, (corpo || {}).senha || ''))) return ERR(403, 'Palavra-passe incorrecta.');
      const pin = String((corpo || {}).pin || '');
      if (!pin) { localStorage.removeItem(k); auditar('actualizar', 'sessao', '', 'Retirou o PIN de desbloqueio deste navegador'); return R200({ ok: true, temPin: false }); }
      if (!/^[0-9]{4,8}$/.test(pin)) return ERR(400, 'O PIN tem de ter de 4 a 8 algarismos.');
      const sal = aleat(16); localStorage.setItem(k, JSON.stringify({ s: sal, h: await pinHash(pin, sal), f: 0 }));
      auditar('actualizar', 'sessao', '', 'Definiu o PIN de desbloqueio deste navegador'); return R200({ ok: true, temPin: true });
    }
    if (cam === '/api/desbloquear' && (corpo || {}).pin && !(corpo || {}).senha) {
      const k = 'sgrh-web-pin-' + S.sess.uid; let pg = null; try { pg = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { }
      if (!pg) return ERR(403, 'Este navegador não tem PIN: desbloqueie com a palavra-passe.');
      if (await pinHash(String(corpo.pin), pg.s) !== pg.h) {
        pg.f = (pg.f || 0) + 1; auditar('falha de desbloqueio', 'sessao', '', 'PIN errado ao desbloquear');
        if (pg.f >= 5) { localStorage.removeItem(k); return ERR(403, 'PIN incorrecto. Por segurança o PIN foi desactivado: desbloqueie com a palavra-passe.'); }
        localStorage.setItem(k, JSON.stringify(pg)); return ERR(403, 'PIN incorrecto.');
      }
      if (pg.f) { pg.f = 0; localStorage.setItem(k, JSON.stringify(pg)); }
      S.sess.bloqueada = false; await guardarSessao(); return R200({ ok: true });
    }
    if (cam === '/api/desbloquear') {
      const u = S.cols.utilizadores[S.sess.uid];
      if (!(await verificaSenha(u, (corpo || {}).senha || ''))) return ERR(403, 'Palavra-passe incorrecta.'); // 2.14.9: 403 (era 401, que o ecrã lia como «sessão expirada»)
      S.sess.bloqueada = false; await guardarSessao(); return R200({ ok: true });
    }
    // 2.14.3 (69): desbloquear e terminar sessões a partir da Web, com confirmação e Auditoria
    if (cam === '/api/desbloquear-conta' && met === 'POST') {
      const u = Object.values(S.cols.utilizadores || {}).find(x => String(x.utilizador).toLowerCase() === String((corpo || {}).utilizador || '').toLowerCase());
      if (!u) return ERR(404, 'Conta não encontrada.');
      if (S.sess.perfil !== 'Administrador') return ERR(403, 'Só os Administradores desbloqueiam contas.');
      if (!(await confSenha(corpo))) return ERR(403, 'Confirme com a sua palavra-passe para desbloquear contas (campo «confirmo»).');
      try { localStorage.setItem('sgrh-web-tent', '[]'); } catch (e) { }
      auditar('desbloquear', 'utilizadores', u.id, 'Desbloqueou as tentativas de entrada da conta ' + u.utilizador + ' (versão Web)');
      return R200({ ok: true });
    }
    if (cam === '/api/terminar-sessoes' && met === 'POST') {
      const u = Object.values(S.cols.utilizadores || {}).find(x => String(x.utilizador).toLowerCase() === String((corpo || {}).utilizador || '').toLowerCase());
      if (!u) return ERR(404, 'Conta não encontrada.');
      if (S.sess.perfil !== 'Administrador') return ERR(403, 'Só os Administradores terminam sessões.');
      if (!(await confSenha(corpo))) return ERR(403, 'Confirme com a sua palavra-passe para terminar sessões (campo «confirmo»).');
      const u2 = structuredClone(u); u2.revogadoEm = agora(); S.cols.utilizadores[u.id] = u2; await persistir('utilizadores'); alterou();
      auditar('terminar sessões', 'utilizadores', u.id, 'Terminou as sessões activas da conta ' + u.utilizador + ' (versão Web)');
      return R200({ ok: true });
    }
    if (cam === '/api/senha') return ERR(400, 'Na versão Web (primeira etapa) a palavra-passe muda-se no programa do computador; depois disso, entre aqui com a nova.');
    if (cam === '/api/sync/estado' && !S.versaoScript && !S._pingScript && S.lig) { S._pingScript = true; pedidoNuvem({ accao: 'versao' }).catch(() => { }).finally(() => { setTimeout(() => { S._pingScript = false; }, 60000); }); } // 2.16.1: «sem resposta» até haver um pedido – pergunta-se logo
    if (cam === '/api/sync/estado') return R200({ configurada: true, automatica: true, web: true, dispositivo: 'Navegador (versão Web)', ultimaSync: S.est.ultimaSync, ultimaTentativa: S.est.ultimaTentativa || '', ultimoErro: S.semInternet ? '' : S.est.ultimoErro, revisao: S.est.revisao, revisaoVista: S.est.revisaoVista || 0, porReceber: S.est.porReceber || [], pendentes: temporizadorSync ? 1 : 0, pendentesLista: [], conflitos: S.conflitos.length, andamento: S.sync, modo: S.scriptAntigo ? 'automatico' : 'sempre', semInternet: !!S.semInternet || !navigator.onLine, quota: S.quota || {}, documentosAdiados: true, bytes: 0, pedido: false, versaoScript: S.versaoScript || '', protocoloScript: S.protocoloScript || '', versaoPrograma: W.versao, pacoteCoerente: scriptCompativel(S.protocoloScript || '') });
    if (cam === '/api/sync/agora') { clearTimeout(temporizadorSync); temporizadorSync = null; try { return R200(await sincronizar('manual')); } catch (e) { return ERR(502, e.message); } }
    if (cam === '/api/sync/dispositivos') {
      // 2.21.0 (Fase 1): a Web não conhece o segredo (assina com a credencial da conta). A marca do segredo
      // actual é a do computador que sincronizou mais recentemente; antes era o SHA de um texto vazio e
      // todos os aparelhos apareciam com «segredo anterior».
      const l = await listarAparelhos();
      const comp = l.filter(x => x.acesso !== 'conta' && x.segVer).sort((a, b) => String(b.ultimaSync || '') < String(a.ultimaSync || '') ? -1 : 1);
      return R200({ aparelhos: l, segVerActual: comp.length ? comp[0].segVer : '', segredoMudadoEm: (S.cfg || {}).segredoMudadoEm || '' });
    } // 2.14.1 (pedido 20): mesma forma do programa
    if (cam === '/api/sync/conflitos') return R200(S.sess.perfil === 'Administrador' ? S.conflitos.slice().reverse() : []);
    if (cam === '/api/auditoria') {
      if (met === 'POST') { auditar(corpo.accao || 'registo', corpo.colecao || '', corpo.id || '', corpo.resumo || ''); return R200({ ok: true }); }
      if (S.sess.perfil === 'Consulta') return ERR(403, 'Sem permissão');
      const lim = Math.min(20000, +q.get('limite') || 2000), fc = q.get('colecao'), fi = q.get('id');
      let todos = S.aud.slice();
      // 2.12 – o Administrador vê também a actividade dos outros computadores e navegadores
      if (q.get('todos') === '1' && S.sess.perfil === 'Administrador') {
        try {
          if (!S.man) S.man = (await obterManifesto())[0];
          for (const [k, e] of Object.entries(S.man.entradas || {})) {
            if (!k.startsWith('auditoria/') || e.apagado || k === 'auditoria/' + disp + '.jsonl') continue;
            try { dec.decode(await obterObjecto(e.obj, e.partes)).split('\n').forEach(l => { if (l.trim()) try { todos.push(JSON.parse(l)); } catch (er) { } }); } catch (er) { }
          }
        } catch (er) { }
      }
      return R200(todos.filter(a => (!fc || a.colecao === fc) && (!fi || a.id === fi) && (S.sess.perfil === 'Administrador' || S.sess.perfil === 'Técnico Sénior' || a.utilizador === S.sess.login)) /* 2.15.2 (4.3) */.sort((a, b) => a.data < b.data ? 1 : -1).slice(0, lim));
    }
    if (cam === '/api/previdencia/resumo') {
      const pt = {}, pe = {}, pa = {}; let conf = 0, total = 0, ab = 0;
      Object.values(S.cols.previdencia || {}).forEach(d => { total++; if (d.confidencial === true) { conf++; pt['Caso confidencial'] = (pt['Caso confidencial'] || 0) + 1; } else pt[d.tipo] = (pt[d.tipo] || 0) + 1; const e = d.estado || 'Em curso'; pe[e] = (pe[e] || 0) + 1; if (!['Concluído', 'Arquivado', 'Indeferido'].includes(e)) ab++; if (String(d.data || '').length >= 4) pa[d.data.slice(0, 4)] = (pa[d.data.slice(0, 4)] || 0) + 1; });
      return R200({ total, confidenciais: conf, abertos: ab, porTipo: pt, porEstado: pe, porAno: pa });
    }
    if (cam === '/api/assistente/historico') {
      if (met === 'DELETE') { await guardarCifrado('hist:' + S.sess.uid, []); enviarHistNuvem([]).catch(() => { }); return R200({ ok: true }); }
      return R200(await historicoAssistente());
    }
    if (cam === '/api/folhas/resumo' && met === 'GET') { // 2.14 – E1: totais por mês e orgânico, sem nomes
      if (!podeEscrever('funcionarios')) return ERR(403, 'Área reservada à equipa de Recursos Humanos.');
      const m = {}; Object.values(S.cols.remuneracoes || {}).forEach(d => { if (!d.mes) return; const k = d.mes + '|' + (d.organico || ''); const t = m[k] = m[k] || { mes: d.mes, organico: d.organico || '', unidade: d.unidadeFolha || '', n: 0, bruto: 0, descontos: 0, bancarios: 0, liquido: 0 }; t.n++; t.bruto += +d.totalAbonos || 0; t.descontos += +d.totalDescontos || 0; t.bancarios += +d.descontosBancarios || 0; t.liquido += +d.liquido || 0; });
      return R200(Object.values(m).sort((a, b) => b.mes.localeCompare(a.mes) || a.organico.localeCompare(b.organico)));
    }
    { const mt = cam.match(/^\/api\/anexos\/([A-Za-z0-9_-]+)\/texto$/); if (mt && met === 'POST') return textoAnexoWeb(mt[1], corpo || {}); }
    if (cam === '/api/assistente' && corpo && corpo.semHistorico) {
      // 2.14 – leitura de fichas: recorte sem nomes, sem histórico, resposta em JSON
      const pergunta = String(corpo.pergunta || '').trim(); if (!pergunta || !corpo.imagem) return ERR(400, 'Falta o recorte da ficha.');
      try { const o = await pedidoNuvem({ accao: 'assistente', nome: 'assistente', sha: await sha256hex(enc.encode(pergunta + '\n' + (corpo.pagina || ''))), pergunta, pagina: corpo.pagina || '', leitura: true, historico: [], primeira: false, tratamento: '', perfil: S.sess.perfil, mapa: '', imagem: corpo.imagem, mime: corpo.mime || 'image/jpeg', hora: agora().slice(11, 16) }); return R200({ resposta: String(o.resposta || ''), modelo: o.modelo, quando: agora() }); }
      catch (e) { return ERR(502, e.message); }
    }
    if (cam === '/api/assistente') {
      const p = String(corpo.pergunta || '').trim() || 'Explique o que se vê nesta imagem do SGRH-Marávia e o que devo fazer.';
      const hist = await historicoAssistente();
      const hoje = agora().slice(0, 10), h = new Date().getHours();
      const sauda = h >= 5 && h < 12 ? 'Bom dia' : h < 18 && h >= 12 ? 'Boa tarde' : 'Boa noite';
      let pergunta = p; if (String(corpo.contexto || '').trim()) pergunta = 'Pedido: ' + p + '\n\n[Texto do ' + (corpo.nomeDoc || 'documento aberto') + ' – usa-o para responder; se pedirem para redigir ou melhorar, devolve o texto pronto a colar]\n' + String(corpo.contexto).slice(0, 6000);
      const texto = pergunta + '\n' + (corpo.pagina || '');
      try {
        const o = await pedidoNuvem({ accao: 'assistente', nome: 'assistente', sha: await sha256hex(enc.encode(texto)), pergunta, pagina: corpo.pagina || '', saudacao: sauda, historico: hist.slice(-12).map(t => ({ papel: t.papel === 'assistente' ? 'model' : 'user', texto: t.texto })), primeira: !hist.some(t => (t.quando || '').startsWith(hoje)), tratamento: (S.sess.nome || '').split(/\s+/)[0] || '', perfil: S.sess.perfil, mapa: corpo.mapa || '', imagem: corpo.imagem || '', mime: corpo.mime || '', hora: agora().slice(11, 16) });
        const resp = String(o.resposta || '');
        hist.push({ quando: agora(), papel: 'eu', texto: p, imagem: !!corpo.imagem }, { quando: agora(), papel: 'assistente', texto: resp });
        await guardarCifrado('hist:' + S.sess.uid, hist.slice(-300));
        enviarHistNuvem(hist.slice(-300)).catch(() => { });
        return R200({ resposta: resp, modelo: o.modelo, quando: agora() });
      } catch (e) { return ERR(502, e.message); }
    }
    // 2.19.0: descarregar pela Web o programa para Windows publicado na nuvem (o mesmo da actualização
    // automática), conferido pelo SHA-256 do manifesto; o programa confere ainda a assinatura ao instalar
    if (cam === '/api/actualizacao/web-programa') {
      let m; try { const o = await pedidoNuvem({ accao: 'obter', nome: 'actualizacao-v1' }); if (!o.conteudo) throw new Error(); m = JSON.parse(dec.decode(await decifrar(S.chave, deB64(o.conteudo)))); } catch (e) { return ERR(404, 'Ainda não há nenhuma versão do programa publicada na nuvem.'); }
      if (met !== 'POST') return R200({ versao: m.versao, tam: m.tam, data: m.data, notas: m.notas || '' });
      let exe; try { exe = await obterObjecto(m.obj, m.partes); } catch (e) { return ERR(502, 'Não foi possível descarregar o programa da nuvem: ' + e.message); }
      if ((await sha256hex(exe)) !== m.sha256) return ERR(409, 'O programa descarregado não confere com o manifesto (SHA-256 diferente). Não foi gravado.');
      return new Response(exe, { status: 200, headers: { 'Content-Type': 'application/octet-stream', 'X-SGRH-Versao': m.versao } });
    }
    if (cam === '/api/actualizacao' || cam === '/api/actualizacao/progresso') return R200({ versaoActual: W.versao, disponivel: false, web: true, nota: 'A versão Web actualiza-se sozinha quando o site é publicado de novo.' });
    if (cam === '/api/biblioteca' && met === 'GET') {
      let l = []; try { const r = await fetchOriginal('biblioteca.json'); l = await r.json(); } catch (e) { }
      if (!S.man) try { S.man = (await obterManifesto())[0]; } catch (e) { }
      const ent = S.man ? S.man.entradas : {};
      // 2.14 – H2: o mesmo catálogo do programa – substituições, documentos acrescentados e apagados (biblioteca-extra.json)
      let extra = []; const ex = ent['biblioteca-extra.json'];
      if (ex && !ex.apagado) try { extra = JSON.parse(dec.decode(await obterObjecto(ex.obj, ex.partes))); } catch (e) { extra = []; }
      return R200(catalogoBibWeb(Array.isArray(l) ? l : [], Array.isArray(extra) ? extra : [], ent));
    }
    // 2.14.3 (100): estado de cada item da Biblioteca na Web – abre, ou a razão clara de não abrir
    if (cam === '/api/biblioteca/estado' && met === 'GET') {
      let l = []; try { const r = await fetchOriginal('biblioteca.json'); l = await r.json(); } catch (e) { }
      if (!S.man) try { S.man = (await obterManifesto())[0]; } catch (e) { }
      const ent = S.man ? S.man.entradas : {};
      const apagados = new Set(); (S.cols.documentos || []).forEach(d => { if (d.apagado) apagados.add(String(d.apagado).toLowerCase()); });
      const itens = (Array.isArray(l) ? l : []).filter(d => d.ficheiro).map(d => {
        const e = entradaFlex(ent, 'biblioteca/' + d.ficheiro);
        if (apagados.has(String(d.ficheiro).toLowerCase())) return { titulo: d.titulo, ficheiro: d.ficheiro, categoria: d.categoria, estado: 'apagado', razao: 'Documento apagado da Biblioteca por decisão do Administrador.' };
        if (e && !e.apagado) return { titulo: d.titulo, ficheiro: d.ficheiro, categoria: d.categoria, estado: 'abre', tamanho: e.tam || 0 };
        return { titulo: d.titulo, ficheiro: d.ficheiro, categoria: d.categoria, estado: 'falta', razao: 'Ainda não chegou à nuvem: sincronize o computador de origem, ou traga o ficheiro outra vez (Sincronização › Estado mostra se há documentos adiados).' };
      }).concat((Array.isArray(l) ? l : []).filter(d => !d.ficheiro).map(d => ({ titulo: d.titulo, ficheiro: '', categoria: d.categoria, estado: 'referencia', razao: 'Só com a referência: o texto está no Boletim da República.' })));
      return R200({ itens, web: true, agora: agora() });
    }
    if (cam === '/api/mapas' && met === 'GET') {
      const out = {}; for (const n of ['distrito', 'postos', 'contexto', 'localidades']) { try { const r = await fetchOriginal('mapas/' + n + '.geojson'); if (r.ok) out[n] = await r.json(); } catch (e) { } }
      out._origem = { distrito: 'geoBoundaries (gbOpen) – embutido', postos: 'geoBoundaries (gbOpen) – embutido', contexto: 'geoBoundaries (gbOpen) – embutido', localidades: 'Limites administrativos oficiais (2025) – as 14 localidades de Marávia, embutido' };
      return R200(out);
    }
    if (cam === '/api/presenca' || cam.startsWith('/api/mensagens')) { const rm = await rotasMensagens(cam, met, corpo || {}); if (rm) return rm; }
    if (cam === '/api/acesso/pedidos' || cam === '/api/acesso/decidir' || cam === '/api/acesso/reiniciar') { const ra = await rotasAcesso(cam, met, corpo || {}); if (ra) return ra; }
    if (cam === '/api/copias' && met === 'GET') return R200([]);
    { const ma = cam.match(/^\/api\/anexos\/([A-Za-z0-9_-]{1,64})$/); if (ma && met === 'POST') return anexarWeb(ma[1], corpo._fd); }
    if (cam.startsWith('/api/mensagens')) return ERR(501, 'As mensagens privadas chegam na próxima etapa da versão Web; por agora use o programa do computador.');
    return ERR(501, SO_EXE);
  };

  /* ---------------- intercepção de fetch ---------------- */
  window.fetch = async function (entrada, opcoes) {
    const url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
    let u; try { u = new URL(url, location.href); } catch (e) { return fetchOriginal(entrada, opcoes); }
    // 2.14.8 – sonda (só quando não há config-web.js): à primeira chamada /api pergunta se há um
    // programa do computador a responder. Se houver (EXE local ou modo rede), todos os pedidos
    // passam-lhe directamente, como sempre. Se não houver (alojamento público, ficheiro aberto),
    // o motor liga-se e responde ele próprio — acabou o «Não foi possível iniciar – Erro 404».
    if (MODO === 'sonda') {
      if (!/\/api\//.test(u.pathname)) return fetchOriginal(entrada, opcoes);
      let real = false;
      for (let t = 0; t < 3 && !real; t++) {
        try {
          const p = await fetchOriginal('/api/estado', { cache: 'no-store' });
          if (p && p.ok) { const j = await p.json().catch(() => null); real = !!(j && (j.assinatura === 'SGRH-MARAVIA-RRH' || j.assinatura === 'SGRH-Maravia')); }
          if (p && p.status === 404) break; // alojamento sem programa: não vale a pena repetir
        } catch (e) { real = false; }
        if (!real && t < 2) await new Promise(r => setTimeout(r, 800));
      }
      MODO = real ? 'local' : 'web';
      if (MODO === 'web') arrancarMotor();
    }
    if (MODO !== 'web') return fetchOriginal(entrada, opcoes);
    const cf = casarFich(url);
    if (cf) {
      try { const b = await obterFicheiro(cf.tipo, cf.rel); return new Response(b, { status: 200, headers: { 'Content-Type': b.type } }); }
      catch (e) { const msg = /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? 'Não foi possível trazer o documento da nuvem (sem ligação ou a nuvem não respondeu). Verifique a Internet e tente de novo.' : /authentication failed|danificad|incompleto/i.test(e.message) ? 'O documento está danificado na nuvem. O computador do Administrador volta a enviá-lo na próxima sincronização.' : e.message; return new Response(JSON.stringify({ erro: msg }), { status: e.st || 502, headers: { 'Content-Type': 'application/json' } }); } /* 2.16.0 (7.4): mensagens claras em vez de «Failed to fetch» */
    }
    if (u.origin !== location.origin || !/\/api\//.test(u.pathname)) return fetchOriginal(entrada, opcoes);
    const cam = u.pathname.slice(u.pathname.indexOf('/api/'));
    const met = ((opcoes && opcoes.method) || 'GET').toUpperCase();
    let corpo = {};
    if (opcoes && typeof opcoes.body === 'string') { try { corpo = JSON.parse(opcoes.body); } catch (e) { corpo = {}; } }
    else if (opcoes && opcoes.body instanceof FormData) corpo = { _formulario: true, _fd: opcoes.body };
    let st, o;
    try { [st, o] = await rotas(met, cam, u.searchParams, corpo || {}); }
    catch (e) { console.error(e); st = 500; o = { erro: 'Erro na versão Web: ' + e.message }; }
    return new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json' } });
  };

  /* 2.14.8 – tudo o que é só da versão Web (mosaicos, aplicação instalável, sincronização periódica)
     arranca agora dentro de arrancarMotor(): no computador (modo local) nada disto corre; no site
     publicado corre logo, ou logo que a sonda decide que não há programa a responder. */
  let motorArrancado = false;
  const arrancarMotor = () => {
    if (motorArrancado) return;
    motorArrancado = true;
    /* 2.14.8 (revisão): na Web publicada o SGRH_WEB tem de EXISTIR para o resto do programa
       esconder o que é só do computador (publicar versões, pacote de instalação, preparação da
       pasta do site, chave de cópias…). Era o motivo de cartões do EXE aparecerem no site e de
       erros tipo 403/«A ligação ao programa falhou» ao clicá-los. */
    window.SGRH_WEB = W;
    ligarInterceptosDocumento();
  /* mapas: na versão Web os mosaicos vêm directamente dos fornecedores */
  document.documentElement.classList.add('modo-web');
  window.SGRH_MOSAICOS = { osm: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', satelite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' };
  /* aplicação instalável */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => { /* 2.20.0 (7.1): procura logo a versão nova e de hora a hora */ try { reg.update(); setInterval(() => reg.update().catch(() => { }), 3600000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => { }); }); } catch (e) { } }).catch(() => { });    // 2.14.5 (119 + auditoria A): aviso ACESSÍVEL de nova versão, com «Actualizar»; a versão
    // anterior continua a servir até a pessoa aceitar (o worker novo só assume depois do toque)
    const pedirActivacao = () => { try { if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage('sgrh-actualizar'); } catch (e) { } };
    const avisoVersao = v => {
      try { if (sessionStorage.getItem('sgrh-aviso-versao') === v) return; sessionStorage.setItem('sgrh-aviso-versao', v); } catch (e) { }
      if (document.querySelector('#sgrh-aviso-nova-versao')) return;
      const n = document.createElement('div');
      n.id = 'sgrh-aviso-nova-versao';
      n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite'); n.setAttribute('aria-label', 'Nova versão disponível');
      n.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;background:#0d4a36;color:#fff;border-radius:999px;padding:12px 18px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.3);font-size:14px';
      n.innerHTML = '<span>Nova versão disponível (' + String(v || '').replace(/[^0-9a-zA-Z.]/g, '') + ')</span>';
      const b = document.createElement('button');
      b.textContent = 'Actualizar'; b.style.cssText = 'border:0;border-radius:999px;padding:8px 16px;background:#fff;color:#0d4a36;font-weight:600;cursor:pointer';
      b.onclick = () => { pedirActivacao(); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); setTimeout(() => location.reload(), 3000); };
      n.appendChild(b); document.body.appendChild(n);
      setTimeout(() => n.remove(), 120000);
    };
    navigator.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.tipo === 'versao-nova' && ev.data.versao) avisoVersao(ev.data.versao); });
    try { navigator.serviceWorker.getRegistration().then(reg => { if (reg && reg.waiting && navigator.serviceWorker.controller) avisoVersao((window.R && R.versao) || ''); }); } catch (e) { }
  }
  /* sincronização periódica e ao fechar */
  /* 2.14 – B2–B5: procura de novidades com uma pergunta mínima ao script («qual é a revisão?»).
     15 s com a página visível e em uso; 60 s sem uso há 5 min; parada com a página escondida (retoma ao voltar);
     abranda quando as quotas do Google passam dos 70 %. Sem Internet espera e retoma sozinha. */
  let ultimaPeriodica = Date.now(), ultimaConsulta = 0, ultimaActividade = Date.now(), ultimosAvisos = 0;
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => document.addEventListener(ev, () => { ultimaActividade = Date.now(); }, { passive: true, capture: true }));
  const LIM = { pedidos: 60000, propriedades: 50000, urlfetch: 20000 };
  const fraccao = () => Math.max(0, ...Object.keys(LIM).map(k => (+((S.quota || {})[k]) || 0) / LIM[k]));
  const intervaloWeb = () => { let d = Date.now() - ultimaActividade > 5 * 60000 ? 60000 : 10000; const f = fraccao(); if (f >= 0.9) d = 600000; else if (f >= 0.7) d *= 4; return d; }; // 2.14.1 (pedido 51): consulta leve a cada 10 s com a página aberta
  const consultar = async () => {
    if (!S.sess || S.sess.bloqueada || syncEmCurso || document.hidden) return;
    if (!navigator.onLine) { S.semInternet = true; return; }
    if (S.scriptAntigo) { // script por actualizar: como na 2.13 (intervalo)
      const min = Math.min(60, Math.max(5, +((S.cfg || {}).minutosSync) || 15));
      if (Date.now() - ultimaPeriodica >= min * 60000) { ultimaPeriodica = Date.now(); sincronizar('periódica').catch(() => { }); }
      return;
    }
    if (Date.now() - ultimaConsulta < intervaloWeb()) return;
    ultimaConsulta = Date.now();
    try {
      const o = await pedidoNuvem({ accao: 'revisao' });
      nuvemRespondeu(); if (o.quota) S.quota = o.quota;
      if (typeof o.revisao === 'number' && o.revisao !== S.est.revisao) { ultimaPeriodica = Date.now(); await sincronizar('novidades de outro aparelho'); }
      else if (Date.now() - ultimaPeriodica > 30 * 60000) { ultimaPeriodica = Date.now(); await sincronizar('verificação'); }
      if (Date.now() - ultimosAvisos > 20 * 60000) { ultimosAvisos = Date.now(); verificarSegredoNovo().catch(() => { }); }
    } catch (e) {
      if (/acção desconhecida/.test(e.message)) S.scriptAntigo = true;
      else registarFalhaNuvem(e);
    }
  };
  setInterval(consultar, 2000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { ultimaActividade = Date.now(); ultimaConsulta = 0; consultar(); } });
  window.addEventListener('online', () => { S.semInternet = false; if (S.sess) sincronizar('Internet de volta').catch(() => { }); });
  window.addEventListener('offline', () => { S.semInternet = true; });
  }; // fim de arrancarMotor
  if (MODO === 'web') arrancarMotor(); // site gerado pelo programa: arranca logo; na sonda, arranca após a decisão
  // 2.14 – D3: segredo novo da instituição. 2.14.5 (S-01): a Web já não usa o segredo – os seus
  // pedidos vão assinados com a credencial de cada conta, que não muda com a troca de segredo;
  // nada há a adoptar aqui (o aviso cifrado segue a servir ao programa de computador).
  const verificarSegredoNovo = async () => { };
  window.SGRH_WEB_INTERNO = { S, sincronizar, goJSON, serializar, obterEnvelopes, urlServico, modo: () => MODO, chavesReservadas: () => Object.keys(S.kr || {}) };
})();

/* SGRH-Marávia 2.11 – código do serviço de sincronização (script publicado como aplicação Web) */
'use strict';
R.codigoAppsScript = () => `/**
 * SGRH-Marávia 2.11 – Serviço de sincronização e cópias (Apps Script)
 * 2.11: assinatura canónica (cobre a pasta e a revisão), número único por pedido (repetições recusadas)
 *       e comparação em tempo constante. Os computadores com versões anteriores continuam a funcionar;
 *       quando todos tiverem a 2.11, mude EXIGIR_V2 para true.
 * 2.10: versão Web – acção pública «acesso_web», só de leitura, que entrega os envelopes de acesso
 *       (cifrados com a palavra-passe de cada conta). Não entrega dados nem permite escrever.
 *       Depois de colar o código: Implementar › Gerir implementações › Editar › Nova versão.
 * 2.7: saudação decidida pelo programa (já não diz «Bom dia» à tarde); o assistente lê até 9000 caracteres
 *      (documento aberto no editor ou anexado). As mensagens rápidas e a mudança de conta usam as acções já existentes.
 * 2.5: acção «aviso» – mensagens de correio dos pedidos de acesso (aprovação, recusa, aviso ao Administrador).
 * 2.6: assistente com histórico da conversa, imagens, mapa do programa e troca automática de modelo.
 * 2.5: acção «assistente» (opcional) – responde a perguntas sobre o programa e as regras de RH com o Gemini.
 *      Gratuito: crie uma chave em https://aistudio.google.com (plano gratuito) e guarde-a em
 *      Configurações do projecto › Propriedades do script › GEMINI_CHAVE. Não são enviados dados pessoais.
 * Autor: Alberto Adélia Manhice
 *
 * Guarda os dados do SGRH numa pasta privada do Drive, SEMPRE CIFRADOS pelo programa
 * (o script nunca vê os dados em claro), recebe as sugestões e indica novas versões.
 * Cada pedido é assinado (HMAC-SHA256) com o SEGREDO: o segredo nunca viaja pela rede.
 *
 * INSTALAÇÃO
 * 1. Crie uma folha de cálculo (ex.: «SGRH-Marávia – Serviço»); Extensões › Apps Script.
 * 2. Apague o conteúdo, cole este código e altere SEGREDO e NOTIFICAR.
 * 3. Implementar › Nova implementação › Aplicação Web · Executar como: Eu ·
 *    Quem tem acesso: Qualquer pessoa. Autorize (Avançadas › Ir para o projecto › Permitir).
 * 4. No SGRH (Configuração › Sincronização) indique: o ID de implementação (AKfycb…),
 *    o ID da pasta do Drive e o mesmo segredo.
 * 5. Se alterar o código: Implementar › Gerir implementações › Editar › Nova versão.
 *    (Na 2.5 é preciso fazer isto uma vez, para os avisos dos pedidos de acesso chegarem por correio.)
 */
const SEGREDO = 'mude-este-segredo';           // igual ao segredo indicado no SGRH
const NOTIFICAR = 'seu.email@exemplo.com';     // quem recebe o aviso das sugestões
const MANTER_COPIAS = 60;                       // cópias completas a conservar
const EXIGIR_V2 = false;                        // true quando todos os computadores tiverem a versão 2.11 ou posterior

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.accao === 'acesso_web') return acessoWeb();
    const agora = Math.floor(Date.now() / 1000);
    if (!d.ts || Math.abs(agora - Number(d.ts)) > 900) return resp({ ok: false, erro: 'pedido fora de prazo – acerte o relógio do computador' });
    // 2.11 – assinatura canónica (v2): cobre a acção, o nome, o resumo, a hora, a pasta, a revisão e um
    // número único (não se aceita o mesmo pedido duas vezes). A comparação é feita em tempo constante.
    if (d.assinatura2) {
      const c = k => d[k] == null ? '' : String(d[k]);
      if (!igual(hmac(['2', c('accao'), c('nome'), c('sha'), c('ts'), c('pasta'), c('revisaoBase'), c('nonce')].join('|')), String(d.assinatura2))) return resp({ ok: false, erro: 'assinatura inválida (segredo diferente)' });
      if (!/^[0-9a-f]{16,64}$/.test(c('nonce'))) return resp({ ok: false, erro: 'pedido sem número único' });
      const cache = CacheService.getScriptCache(), kn = 'n:' + d.nonce;
      if (cache.get(kn)) return resp({ ok: false, erro: 'pedido repetido (recusado)' });
      cache.put(kn, '1', 1800);
    } else {
      if (EXIGIR_V2) return resp({ ok: false, erro: 'actualize o SGRH-Marávia (2.11 ou posterior) neste computador' });
      if (!igual(hmac([d.accao || '', d.nome || '', d.sha || '', d.ts].join('|')), String(d.assinatura || ''))) return resp({ ok: false, erro: 'assinatura inválida (segredo diferente)' });
    }
    if (d.pasta) lembrarPasta(d.pasta);
    switch (d.accao) {
      case 'ping': return resp({ ok: true, mensagem: 'Ligação estabelecida', pasta: d.pasta ? pasta(d).getName() : '' });
      case 'manifesto': return manifesto(d);
      case 'manifesto_guardar': return manifestoGuardar(d);
      case 'obter': return obter(d);
      case 'guardar': return guardar(d);
      case 'copia': return copia(d);
      case 'sugestao': return sugestao(d);
      case 'versao': return versao();
      case 'aviso': return aviso(d);
      case 'assistente': return assistente(d);
    }
    return resp({ ok: false, erro: 'acção desconhecida' });
  } catch (err) { return resp({ ok: false, erro: String(err) }); }
}

// 2.10 – versão Web: a pasta usada pelo programa fica memorizada para a acção pública de leitura dos envelopes
function lembrarPasta(p) { const props = PropertiesService.getScriptProperties(); if (props.getProperty('PASTA_WEB') !== String(p)) props.setProperty('PASTA_WEB', String(p)); }
function acessoWeb() {
  const cache = CacheService.getScriptCache(), c = cache.get('acesso_web');
  if (c) return resp({ ok: true, conteudo: c });
  const p = PropertiesService.getScriptProperties().getProperty('PASTA_WEB');
  if (!p) return resp({ ok: true, conteudo: '' });
  const f = ficheiro(sub({ pasta: p }, 'Objectos'), 'acesso-web-v1');
  const conteudo = f ? Utilities.base64Encode(f.getBlob().getBytes()) : '';
  if (conteudo.length < 90000) cache.put('acesso_web', conteudo, 60);
  return resp({ ok: true, conteudo: conteudo });
}

function igual(a, b) { a = String(a); b = String(b); let r = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return r === 0; }
function hmac(t) { return Utilities.computeHmacSha256Signature(t, SEGREDO).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function sha(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function resp(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function pasta(d) { if (!d.pasta) throw new Error('ID da pasta em falta'); return DriveApp.getFolderById(String(d.pasta).trim()); }
function sub(d, nome) { const p = pasta(d); const it = p.getFoldersByName(nome); return it.hasNext() ? it.next() : p.createFolder(nome); }
function ficheiro(dir, nome) { const it = dir.getFilesByName(nome); return it.hasNext() ? it.next() : null; }
function validarNome(n) { if (!/^[A-Za-z0-9._-]{1,80}$/.test(n || '')) throw new Error('nome inválido'); return n; }

function manifesto(d) {
  const f = ficheiro(sub(d, 'Estado'), 'manifesto.bin');
  const rev = Number(PropertiesService.getScriptProperties().getProperty('rev_' + d.pasta) || 0);
  if (!f) return resp({ ok: true, revisao: rev, conteudo: '' });
  return resp({ ok: true, revisao: rev, conteudo: Utilities.base64Encode(f.getBlob().getBytes()) });
}

function manifestoGuardar(d) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties(), chave = 'rev_' + d.pasta;
    const rev = Number(props.getProperty(chave) || 0);
    if (Number(d.revisaoBase) !== rev) return resp({ ok: false, erro: 'revisão desactualizada (outro computador sincronizou)' });
    const bytes = Utilities.base64Decode(d.conteudo);
    if (sha(bytes) !== d.sha) return resp({ ok: false, erro: 'manifesto corrompido no envio' });
    const dir = sub(d, 'Estado'), f = ficheiro(dir, 'manifesto.bin');
    const blob = Utilities.newBlob(bytes, 'application/octet-stream', 'manifesto.bin');
    if (f) { const ant = ficheiro(dir, 'manifesto-anterior.bin'); if (ant) ant.setTrashed(true); f.setName('manifesto-anterior.bin'); }
    dir.createFile(blob);
    props.setProperty(chave, String(rev + 1));
    return resp({ ok: true, revisao: rev + 1 });
  } finally { lock.releaseLock(); }
}

function obter(d) {
  const f = ficheiro(sub(d, 'Objectos'), validarNome(d.nome));
  if (!f) return resp({ ok: true, conteudo: '' });
  return resp({ ok: true, conteudo: Utilities.base64Encode(f.getBlob().getBytes()) });
}

function guardar(d) {
  const nome = validarNome(d.nome), bytes = Utilities.base64Decode(d.conteudo);
  if (sha(bytes) !== d.sha) return resp({ ok: false, erro: 'objecto corrompido no envio' });
  const dir = sub(d, 'Objectos'), ant = ficheiro(dir, nome);
  dir.createFile(Utilities.newBlob(bytes, 'application/octet-stream', nome));
  if (ant) ant.setTrashed(true);
  return resp({ ok: true });
}

function copia(d) {
  const bytes = Utilities.base64Decode(d.conteudo);
  if (sha(bytes) !== d.sha) return resp({ ok: false, erro: 'cópia corrompida no envio' });
  const dir = sub(d, 'Cópias');
  dir.createFile(Utilities.newBlob(bytes, 'application/octet-stream', validarNome(d.nome)));
  const fs = []; const it = dir.getFiles(); while (it.hasNext()) fs.push(it.next());
  fs.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  fs.slice(MANTER_COPIAS).forEach(f => f.setTrashed(true));
  return resp({ ok: true, ficheiro: d.nome });
}

function sugestao(d) {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName('Sugestões') || folha(ss, 'Sugestões', ['Recebida em', 'ID', 'Instituição', 'Tipo', 'Módulo', 'Título', 'Descrição', 'Prioridade', 'Nome', 'Correio', 'Utilizador', 'Criada em', 'Estado']);
  const ids = sh.getRange(2, 2, Math.max(1, sh.getLastRow() - 1), 1).getValues().flat();
  if (ids.indexOf(d.id) >= 0) return resp({ ok: true, duplicada: true });
  sh.appendRow([new Date(), d.id, d.instituicao, d.tipo, d.modulo, d.titulo, d.descricao, d.prioridade, d.autor, d.email, d.criadoPor, d.criadoEm, 'Recebida']);
  MailApp.sendEmail({ to: NOTIFICAR, subject: '[SGRH-Marávia] Nova sugestão: ' + d.titulo, replyTo: d.email || NOTIFICAR,
    body: 'Nova sugestão no SGRH-Marávia.\\n\\nTipo: ' + d.tipo + '\\nMódulo: ' + d.modulo + '\\nPrioridade: ' + d.prioridade + '\\nDe: ' + (d.autor || d.criadoPor) + (d.email ? ' <' + d.email + '>' : '') + '\\n\\n' + d.descricao });
  if (d.email) MailApp.sendEmail({ to: d.email, subject: '[SGRH-Marávia] Recebemos a sua sugestão', body: 'Obrigado. A sua sugestão «' + d.titulo + '» foi recebida pela Repartição de Recursos Humanos e será analisada.' });
  return resp({ ok: true });
}

function aviso(d) {
  const para = String(d.para || '').trim() || NOTIFICAR;
  const conferir = sha(Utilities.newBlob(String(d.para || '') + '\\n' + String(d.assunto || '') + '\\n' + String(d.corpo || '')).getBytes());
  if (conferir !== d.sha) return resp({ ok: false, erro: 'aviso alterado no envio' });
  if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(para)) return resp({ ok: false, erro: 'endereço inválido' });
  const props = PropertiesService.getScriptProperties(), hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  const n = Number(props.getProperty('avisos_' + hoje) || 0);
  if (n >= 60) return resp({ ok: false, erro: 'limite diário de avisos atingido' });
  props.setProperty('avisos_' + hoje, String(n + 1));
  MailApp.sendEmail({ to: para, subject: String(d.assunto || '[SGRH-Marávia] Aviso').slice(0, 200), body: String(d.corpo || '').slice(0, 8000), replyTo: NOTIFICAR, name: 'SGRH-Marávia' });
  return resp({ ok: true });
}

function assistente(d) {
  const props = PropertiesService.getScriptProperties();
  const chave = (props.getProperty('GEMINI_CHAVE') || '').trim();
  if (!chave) return resp({ ok: false, erro: 'assistente não configurado (falta a GEMINI_CHAVE nas propriedades do script)' });
  const conferir = sha(Utilities.newBlob(String(d.pergunta || '') + '\\n' + String(d.pagina || '')).getBytes());
  if (conferir !== d.sha) return resp({ ok: false, erro: 'pergunta alterada no envio' });
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  const n = Number(props.getProperty('assist_' + hoje) || 0);
  if (n >= 300) return resp({ ok: false, erro: 'limite diário de perguntas atingido – tente amanhã' });
  props.setProperty('assist_' + hoje, String(n + 1));
  limparContadores(props, hoje);
  const sistema = [
    'És o assistente do SGRH-Marávia, o programa de gestão de recursos humanos do Serviço Distrital de Educação, Juventude e Tecnologia de Marávia (Província de Tete, Moçambique).',
    'Língua: português de Moçambique com a ortografia anterior ao Acordo Ortográfico (actual, acção, direcção, efectivo, projecto). Diz sempre «palavra-passe», nunca «senha». Usa o travessão «–». Escreve «Estatuto Geral dos Funcionários e Agentes do Estado (EGFAE)».',
    'Estilo: respostas curtas, simples e directas, como um colega experiente. Começa pela resposta. Usa passos numerados só quando houver passos. Máximo de 8 linhas, salvo se pedirem mais.',
    d.primeira ? ('É a primeira conversa de hoje' + (d.tratamento ? ' com ' + d.tratamento : '') + ': começa exactamente com «' + (d.saudacao || 'Olá') + (d.tratamento ? ', ' + d.tratamento : '') + '!» (são ' + (d.hora || '') + '; não uses outra saudação).')
      : 'A conversa já vem de antes hoje: NÃO cumprimentes de novo, NÃO digas «Como posso ajudá-lo hoje?»; responde logo ao assunto, ligando ao que já se falou quando fizer sentido.',
    'Nunca termines com perguntas feitas como «Como posso ajudá-lo hoje?». Se faltar informação, faz uma única pergunta concreta.',
    'Quando indicares uma página do programa, usa uma ligação no formato [Nome da página](#/rota) com a rota do mapa abaixo. Não inventes menus, páginas nem botões que não estejam no mapa; se não souberes onde está, diz que não sabes.',
    'Normas: EGFAE (Lei n.º 4/2022), Regulamento do EGFAE, TSU, SAD (Decreto n.º 69/2026), SCR, aposentação aos 65 anos (Lei n.º 10/2026). Se não tiveres a certeza de uma norma, diz que deve ser confirmada no Boletim da República.',
    'Perfil de quem pergunta: ' + String(d.perfil || '') + '. Página aberta: ' + String(d.pagina || '') + '.',
    'Mapa do programa (menus, páginas e o que fazem):\\n' + String(d.mapa || '').slice(0, 12000)
  ].join('\\n');
  const conteudos = [];
  (d.historico || []).slice(-12).forEach(h => { if (h && h.texto) conteudos.push({ role: h.papel === 'model' ? 'model' : 'user', parts: [{ text: String(h.texto).slice(0, 4000) }] }); });
  const partes = [{ text: String(d.pergunta).slice(0, 9000) }];
  if (d.imagem && /^image\\//.test(String(d.mime || ''))) partes.push({ inline_data: { mime_type: d.mime, data: d.imagem } });
  conteudos.push({ role: 'user', parts: partes });
  const preferido = (props.getProperty('GEMINI_MODELO') || '').trim();
  const modelos = [preferido, 'gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-lite-latest'].filter((m, i, a) => m && a.indexOf(m) === i);
  let ultimo = 0;
  for (const modelo of modelos) {
    const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': chave },
      payload: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: conteudos, generationConfig: { temperature: 0.3, maxOutputTokens: 1500 } })
    });
    ultimo = r.getResponseCode();
    if (ultimo === 200) {
      const j = JSON.parse(r.getContentText());
      const t = (((j.candidates || [])[0] || {}).content || {}).parts || [];
      if (modelo !== preferido) props.setProperty('GEMINI_MODELO', modelo); // passa a usar o que funcionou
      return resp({ ok: true, modelo: modelo, resposta: t.map(p => p.text || '').join('').trim() || 'Sem resposta.' });
    }
    if (ultimo === 400 || ultimo === 401 || ultimo === 403) break; // problema da chave ou do pedido
  }
  return resp({ ok: false, erro: 'o assistente não respondeu (' + ultimo + ')' + (ultimo === 503 || ultimo === 429 ? ' – o serviço está ocupado, tente daqui a um minuto' : '') });
}

function limparContadores(props, hoje) {
  try {
    const todas = props.getProperties();
    Object.keys(todas).forEach(k => { if ((/^assist_|^avisos_/).test(k) && k.slice(-10) < hoje) props.deleteProperty(k); });
  } catch (e) { }
}

function versao() {
  const sh = SpreadsheetApp.getActive().getSheetByName('Versões');
  if (!sh || sh.getLastRow() < 2) return resp({ ok: true, versao: '', notas: 'Sem versões publicadas.' });
  const v = sh.getRange(sh.getLastRow(), 1, 1, 6).getValues()[0];  // Versão | Data | Ficheiro | SHA-256 | Ligação | Notas
  return resp({ ok: true, versao: String(v[0]), data: v[1], ficheiro: v[2], sha256: v[3], ligacao: v[4], notas: v[5] });
}

function folha(ss, nome, cab) { const sh = ss.insertSheet(nome); sh.appendRow(cab); sh.getRange(1, 1, 1, cab.length).setFontWeight('bold').setBackground('#0d4a36').setFontColor('#ffffff'); sh.setFrozenRows(1); return sh; }
`;

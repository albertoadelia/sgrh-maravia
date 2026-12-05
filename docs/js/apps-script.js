/* SGRH-Marávia 2.14.5 – código do serviço de sincronização (script publicado como aplicação Web) */
'use strict';
R.codigoAppsScript = () => `/**
 * SGRH-Marávia 2.14.5 – Serviço de sincronização e cópias (Apps Script)
 * 2.14.3 (pedido 99): durante a TRANSIÇÃO dos computadores antigos (2.10, assinatura v1) pode-se
 *       pôr EXIGIR_V2 = false – o script aceita temporariamente os pedidos antigos e conta-os
 *       («legado»); a acção «revisao» diz ao programa o estado (exigirV2 + contagens), para o
 *       Administrador ver quando todos já actualizaram e poder voltar a EXIGIR_V2 = true.
 *       ORDEM DA TRANSIÇÃO (procedimento completo no LEIA-ME): cópia › script novo com EXIGIR_V2
 *       = false › publicar › esperar por todos os aparelhos › EXIGIR_V2 = true › trocar o segredo
 *       e a chave dos dados › publicar a versão Web.
 * 2.14: segredo rotativo (SEGREDOS_ANTERIORES aceites só durante a troca; apagá-los revoga os pacotes antigos);
 *       números únicos guardados por pasta; o script recusa funcionar
 *       com o segredo de exemplo; acção leve «revisao» (responde da memória rápida, para a sincronização quase
 *       imediata); contadores de utilização diária; gravação de objectos com bloqueio e controlo de versão
 *       (shaBase) para não se perderem alterações feitas ao mesmo tempo.
 * 2.11: assinatura canónica (cobre a pasta e a revisão), número único por pedido (repetições recusadas)
 *       e comparação em tempo constante. Os computadores com versões anteriores continuam a funcionar
 *       com EXIGIR_V2 = false; quando todos tiverem a 2.11, mude EXIGIR_V2 para true.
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
 *       Quem tem acesso: Qualquer pessoa. Autorize (Avançadas › Ir para o projecto › Permitir).
 * 4. No SGRH (Configuração › Sincronização) indique os dados da implementação e da pasta
 *    directamente no programa. Nunca os registe em documentação ou logs.
 * 5. Se alterar o código: Implementar › Gerir implementações › Editar › Nova versão.
 *    (Na 2.5 é preciso fazer isto uma vez, para os avisos dos pedidos de acesso chegarem por correio.)
 */
const SEGREDO = 'mude-este-segredo';           // igual ao segredo indicado no SGRH
const SCRIPT_VERSAO = '2.14.5';                // 2.14.5 (S-07): deve coincidir com o EXE e a pasta do site
// 2.14 – segredos anteriores ainda aceites durante uma troca de segredo. Quando todos os computadores tiverem
// mudado (ver Sincronização › Segredo), apague-os daqui e publique: os pacotes antigos deixam de funcionar.
const SEGREDOS_ANTERIORES = [];
const NOTIFICAR = 'seu.email@exemplo.com';     // quem recebe o aviso das sugestões
const MANTER_COPIAS = 60;                       // cópias completas a conservar
const EXIGIR_V2 = true;                         // 2.14.3 (pedido 99): durante a transição dos aparelhos com a 2.10 ponha false; quando TODOS tiverem a 2.14.5, volte a true

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    contar('pedidos');
    if (d.accao === 'acesso_web') return acessoWeb();
    // 2.14 – o script não funciona com o segredo de exemplo; um segredo curto (menos de 24 caracteres) é assinalado
    // ao programa, que recomenda «Trocar o Segredo» (gera um de 48 caracteres)
    if (SEGREDO === 'mude-este-segredo' || SEGREDO.length < 12) return resp({ ok: false, erro: 'o script ainda tem o segredo de exemplo (ou um segredo demasiado curto) – altere SEGREDO e publique uma nova versão' });
    const agora = Math.floor(Date.now() / 1000);
    if (!d.ts || Math.abs(agora - Number(d.ts)) > 900) return resp({ ok: false, erro: 'pedido fora de prazo – acerte o relógio do computador' });
    let credencialAssinatura = null;
    if (d.web) {
      if (!d.conta || !d.credencialWeb) return resp({ ok: false, erro: 'credencial Web em falta' });
      const esperada = hmac('web|' + String(d.conta).toLowerCase() + '|' + String(d.epoca || 1), SEGREDO);
      if (!igual(esperada, String(d.credencialWeb))) return resp({ ok: false, erro: 'credencial Web inválida ou revogada' });
      credencialAssinatura = d.credencialWeb;
      const conta = perfilWeb(d);
      if (!conta || !conta.activo) return resp({ ok: false, erro: 'conta Web inexistente ou desactivada' });
      const accao = String(d.accao || '');
      const nome = String(d.nome || '');
      const reserva = /(remuneracoes|previdencia|dados\\/remuneracoes|dados\\/previdencia)/i.test(nome);
      const edita = conta.perfil !== 'Consulta' && (conta.maximo || conta.perfil === 'Administrador' || conta.perfil === 'Técnico de RH');
      if (['guardar', 'copia', 'manifesto_guardar'].includes(accao) && !edita) {
        return resp({ ok: false, erro: 'perfil Consulta não pode escrever na nuvem' });
      }
      if (reserva && !conta.maximo && !(conta.acessos || []).includes(remuneracoesAcesso(nome))) {
        return resp({ ok: false, erro: 'acesso reservado recusado pelo servidor' });
      }
    }
    // 2.11 – assinatura canónica (v2): cobre a acção, o nome, o resumo, a hora, a pasta, a revisão e um
    // número único (não se aceita o mesmo pedido duas vezes). A comparação é feita em tempo constante.
    if (d.assinatura2) {
      const c = k => d[k] == null ? '' : String(d[k]);
      const texto2 = ['2', c('accao'), c('nome'), c('sha'), c('ts'), c('pasta'), c('revisaoBase'), c('nonce')].join('|');
      const chaves = credencialAssinatura ? [credencialAssinatura] : [SEGREDO].concat(SEGREDOS_ANTERIORES);
      if (!chaves.some(sg => igual(hmac(texto2, sg), String(d.assinatura2)))) return resp({ ok: false, erro: 'assinatura inválida (segredo diferente)' });
      if (!/^[0-9a-f]{16,64}$/.test(c('nonce'))) return resp({ ok: false, erro: 'pedido sem número único' });
      if (!reservarNonce(c('pasta'), c('nonce'))) return resp({ ok: false, erro: 'pedido repetido (recusado)' });
    } else {
      if (EXIGIR_V2) return resp({ ok: false, erro: 'actualize o SGRH-Marávia (2.11 ou posterior) neste computador' });
      contar('legado'); // modo antigo: só se EXIGIR_V2 = false; fica contado para se saber se ainda é preciso
      if (!igual(hmac([d.accao || '', d.nome || '', d.sha || '', d.ts].join('|'), SEGREDO), String(d.assinatura || ''))) return resp({ ok: false, erro: 'assinatura inválida (segredo diferente)' });
    }
    if (d.pasta) lembrarPasta(d.pasta);
    switch (d.accao) {
      case 'ping': return resp({ ok: true, mensagem: 'Ligação estabelecida', pasta: d.pasta ? pasta(d).getName() : '' });
      case 'revisao': return revisao(d);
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
function hmac(t, sg) { return Utilities.computeHmacSha256Signature(t, sg || SEGREDO).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function sha(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function resp(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function pasta(d) { if (!d.pasta) throw new Error('ID da pasta em falta'); return DriveApp.getFolderById(String(d.pasta).trim()); }
function sub(d, nome) { const p = pasta(d); const it = p.getFoldersByName(nome); return it.hasNext() ? it.next() : p.createFolder(nome); }
function ficheiro(dir, nome) { const it = dir.getFilesByName(nome); return it.hasNext() ? it.next() : null; }
function validarNome(n) { if (!/^[A-Za-z0-9._-]{1,80}$/.test(n || '')) throw new Error('nome inválido'); return n; }
function perfilWeb(d) {
  const p = PropertiesService.getScriptProperties().getProperty('PASTA_WEB');
  if (!p) return null;
  const f = ficheiro(sub({ pasta: p }, 'Objectos'), 'acesso-perfis-v1');
  if (!f) return null;
  try {
    const contas = JSON.parse(f.getBlob().getDataAsString());
    const login = String(d.conta || '').toLowerCase();
    for (let i = 0; i < contas.length; i++) if (String(contas[i].login || '').toLowerCase() === login) return contas[i];
  } catch (e) {}
  return null;
}
function remuneracoesAcesso(nome) {
  if (/previdencia/i.test(nome)) return 'previdencia';
  if (/remuneracoes/i.test(nome)) return 'remuneracoes';
  return '';
}

// 2.14 – contadores de utilização (memória rápida, não gastam a quota das propriedades)
function hojeTxt() { return Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd'); }
function contar(tipo, n) {
  try { const c = CacheService.getScriptCache(), k = 'q_' + tipo + '_' + hojeTxt(); c.put(k, String(Number(c.get(k) || 0) + (n || 1)), 21600); } catch (e) { }
}
function contagens() {
  const c = CacheService.getScriptCache(), h = hojeTxt(), o = {};
  ['pedidos', 'propriedades', 'urlfetch', 'legado'].forEach(t => o[t] = Number(c.get('q_' + t + '_' + h) || 0));
  return o;
}
// revisão actual da pasta: primeiro a memória rápida, só depois as propriedades
function revAtual(d) {
  const c = CacheService.getScriptCache(), k = 'rv_' + d.pasta, v = c.get(k);
  if (v !== null && v !== undefined) return Number(v);
  contar('propriedades');
  const r = Number(PropertiesService.getScriptProperties().getProperty('rev_' + d.pasta) || 0);
  c.put(k, String(r), 21600);
  return r;
}
// 2.14 – pergunta leve: «qual é a revisão?» (não lê o manifesto); devolve também as contagens do dia
// 2.14.3 (pedido 99b): diz também se ainda se exige a assinatura v2 (EXIGIR_V2) e quantos pedidos
// antigos (v1) chegaram hoje, para o Administrador saber quando todos já actualizaram.
function revisao(d) { return resp({ ok: true, revisao: revAtual(d), quota: contagens(), segredoFraco: SEGREDO.length < 24, exigirV2: EXIGIR_V2, versaoScript: SCRIPT_VERSAO }); }

function manifesto(d) {
  const f = ficheiro(sub(d, 'Estado'), 'manifesto.bin');
  const rev = revAtual(d);
  if (!f) return resp({ ok: true, revisao: rev, conteudo: '' });
  return resp({ ok: true, revisao: rev, conteudo: Utilities.base64Encode(f.getBlob().getBytes()) });
}

function manifestoGuardar(d) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties(), chave = 'rev_' + d.pasta;
    contar('propriedades', 2);
    const rev = Number(props.getProperty(chave) || 0);
    if (Number(d.revisaoBase) !== rev) return resp({ ok: false, erro: 'revisão desactualizada (outro computador sincronizou)' });
    const bytes = Utilities.base64Decode(d.conteudo);
    if (sha(bytes) !== d.sha) return resp({ ok: false, erro: 'manifesto corrompido no envio' });
    const dir = sub(d, 'Estado'), f = ficheiro(dir, 'manifesto.bin');
    const blob = Utilities.newBlob(bytes, 'application/octet-stream', 'manifesto.bin');
    if (f) { const ant = ficheiro(dir, 'manifesto-anterior.bin'); if (ant) ant.setTrashed(true); f.setName('manifesto-anterior.bin'); }
    dir.createFile(blob);
    props.setProperty(chave, String(rev + 1));
    CacheService.getScriptCache().put('rv_' + d.pasta, String(rev + 1), 21600);
    return resp({ ok: true, revisao: rev + 1 });
  } finally { lock.releaseLock(); }
}

function obter(d) {
  const f = ficheiro(sub(d, 'Objectos'), validarNome(d.nome));
  if (!f) return resp({ ok: true, conteudo: '' });
  return resp({ ok: true, conteudo: Utilities.base64Encode(f.getBlob().getBytes()) });
}

// 2.14 – gravação com bloqueio; com shaBase só grava se o objecto ainda for o que o programa leu
// (senão responde «conflito» e o programa volta a ler, fundir e gravar)
function guardar(d) {
  const nome = validarNome(d.nome), bytes = Utilities.base64Decode(d.conteudo);
  if (d.eliminar) {
    const dir = sub(d, 'Objectos'), ant = ficheiro(dir, nome);
    if (ant) ant.setTrashed(true);
    return resp({ ok: true, apagado: true });
  }
  if (sha(bytes) !== d.sha) return resp({ ok: false, erro: 'objecto corrompido no envio' });
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const dir = sub(d, 'Objectos'), ant = ficheiro(dir, nome);
    if (d.shaBase !== undefined && d.shaBase !== null) {
      const actual = ant ? sha(ant.getBlob().getBytes()) : '';
      if (actual !== String(d.shaBase)) return resp({ ok: true, conflito: true, shaActual: actual });
    }
    dir.createFile(Utilities.newBlob(bytes, 'application/octet-stream', nome));
    if (ant) ant.setTrashed(true);
    if (nome === 'acesso-web-v1') CacheService.getScriptCache().remove('acesso_web'); // 2.14 – contas novas entram logo na versão Web
    return resp({ ok: true });
  } finally { lock.releaseLock(); }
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
  if (d.web) {
    const conta = perfilWeb(d);
    const autoriza = conta && conta.activo && (conta.maximo || conta.perfil === 'Administrador' || conta.perfil === 'Técnico de RH');
    if (!autoriza) return resp({ ok: false, erro: 'Avisos por correio reservados ao Administrador' });
    const conhecida = para === NOTIFICAR || (conta && conta.email === para);
    // 2.14.5 (S-05): o destinatário conhecido é uma conta publicada ou NOTIFICAR.
    let contaConhecida = para === NOTIFICAR;
    const p = PropertiesService.getScriptProperties().getProperty('PASTA_WEB');
    if (p) {
      const f = ficheiro(sub({ pasta: p }, 'Objectos'), 'acesso-perfis-v1');
      if (f) {
        try { JSON.parse(f.getBlob().getDataAsString()).forEach(c => { if (c.activo && c.email === para) contaConhecida = true; }); } catch (e) {}
      }
    }
    if (!conhecida && !contaConhecida) return resp({ ok: false, erro: 'Destinatário não conhecido' });
  }
  const conferir = sha(Utilities.newBlob(String(d.para || '') + '\\n' + String(d.assunto || '') + '\\n' + String(d.corpo || '')).getBytes());
  if (conferir !== d.sha) return resp({ ok: false, erro: 'aviso alterado no envio' });
  if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(para)) return resp({ ok: false, erro: 'endereço inválido' });
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  const dono = d.web ? 'conta_' + String(d.conta || '').toLowerCase() : 'global';
  const quotas = [
    { chave: 'avisos_' + dono + '_' + hoje, limite: 60 },
    { chave: 'avisos_total_' + hoje, limite: 300 },
    { chave: 'avisos_dest_' + sha(Utilities.newBlob(para.toLowerCase()).getBytes()) + '_' + hoje, limite: 60 }
  ];
  if (!reservarQuota(quotas)) return resp({ ok: false, erro: 'limite diário de avisos atingido' });
  let enviado = false;
  try {
    MailApp.sendEmail({ to: para, subject: String(d.assunto || '[SGRH-Marávia] Aviso').slice(0, 200), body: String(d.corpo || '').slice(0, 8000), replyTo: NOTIFICAR, name: 'SGRH-Marávia' });
    enviado = true;
    return resp({ ok: true });
  } finally {
    if (!enviado) libertarQuota(quotas);
  }
}

function assistente(d) {
  const props = PropertiesService.getScriptProperties();
  if (d.web) {
    const conta = perfilWeb(d);
    const autorizado = conta && conta.activo && (conta.maximo || conta.perfil === 'Administrador' || conta.perfil === 'Técnico de RH');
    if (!autorizado) return resp({ ok: false, erro: 'Assistente não autorizado para esta conta Web' });
  }
  const chave = (props.getProperty('GEMINI_CHAVE') || '').trim();
  if (!chave) return resp({ ok: false, erro: 'assistente não configurado (falta a GEMINI_CHAVE nas propriedades do script)' });
  const conferir = sha(Utilities.newBlob(String(d.pergunta || '') + '\\n' + String(d.pagina || '')).getBytes());
  if (conferir !== d.sha) return resp({ ok: false, erro: 'pergunta alterada no envio' });
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  const dono = d.web ? 'conta_' + String(d.conta || '').toLowerCase() : 'global';
  const limiteConta = Number(props.getProperty('ASSISTENTE_LIMITE_CONTA') || 60);
  const quotas = [
    { chave: 'assist_' + dono + '_' + hoje, limite: limiteConta },
    { chave: 'assist_total_' + hoje, limite: 300 }
  ];
  if (!reservarQuota(quotas)) return resp({ ok: false, erro: 'limite diário atingido – tente amanhã' });
  limparContadores(props, hoje);
  // 2.14 – leitura de fichas manuscritas: só a recorte da grelha ou dos comentários, sem nomes; resposta em JSON
  const sistema = d.leitura ? ['Lês recortes de fichas de avaliação do desempenho preenchidas à mão (Moçambique). Transcreve com fidelidade, sem inventar.',
    'Responde SÓ com um objecto JSON válido, sem texto antes nem depois e sem blocos de código. Se um valor não se ler, usa null.'].join('\\n') : [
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
  let ultimo = 0, consumido = false;
  try {
    for (const modelo of modelos) {
      contar('urlfetch');
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': chave },
        payload: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: conteudos, generationConfig: { temperature: d.leitura ? 0 : 0.3, maxOutputTokens: d.leitura ? 3000 : 1500 } })
      });
      ultimo = r.getResponseCode();
      if (ultimo === 200) {
        const j = JSON.parse(r.getContentText());
        const t = (((j.candidates || [])[0] || {}).content || {}).parts || [];
        if (modelo !== preferido) props.setProperty('GEMINI_MODELO', modelo);
        consumido = true;
        return resp({ ok: true, modelo: modelo, resposta: t.map(p => p.text || '').join('').trim() || 'Sem resposta.' });
      }
      if (ultimo === 400 || ultimo === 401 || ultimo === 403) break;
    }
    return resp({ ok: false, erro: 'o assistente não respondeu (' + ultimo + ')' + (ultimo === 503 || ultimo === 429 ? ' – o serviço está ocupado, tente daqui a um minuto' : '') });
  } finally {
    if (!consumido) libertarQuota(quotas);
  }
}

function reservarQuota(quotas) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    if (quotas.some(q => Number(props.getProperty(q.chave) || 0) >= q.limite)) return false;
    quotas.forEach(q => props.setProperty(q.chave, String(Number(props.getProperty(q.chave) || 0) + 1)));
    return true;
  } finally { lock.releaseLock(); }
}

function reservarNonce(pastaId, nonce) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties(), agora = Date.now(), chave = 'nonce_' +
      sha(Utilities.newBlob(String(pastaId || '')).getBytes()).slice(0, 16) + '_' + nonce;
    const anterior = Number(props.getProperty(chave) || 0);
    if (anterior && agora - anterior < 1800000) return false;
    const ultimaLimpeza = Number(props.getProperty('nonce_limpieza_ms') || 0);
    if (agora - ultimaLimpeza >= 1800000) {
      const todas = props.getProperties();
      Object.keys(todas).forEach(k => {
        if (/^nonce_[0-9a-f]{16}_[0-9a-f]{16,64}$/.test(k) && agora - Number(todas[k]) >= 1800000) props.deleteProperty(k);
      });
      props.setProperty('nonce_limpieza_ms', String(agora));
    }
    props.setProperty(chave, String(agora));
    return true;
  } finally { lock.releaseLock(); }
}

function libertarQuota(quotas) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    quotas.forEach(q => props.setProperty(q.chave, String(Math.max(0, Number(props.getProperty(q.chave) || 0) - 1))));
  } finally { lock.releaseLock(); }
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

/* SGRH-Marávia 2.14.8 – código do serviço de sincronização (script publicado como aplicação Web) */
'use strict';
R.codigoAppsScript = () => `/**
 * SGRH-Marávia 2.19.0 – Serviço de sincronização e cópias (Apps Script)
 * 2.18.0: e-mails assinados (enviarEmail), mensagens próprias no Portal, «Esqueceu?» da Web (senha_pedido).
 * 2.14.7 (auditoria pós-entrega 2.14.6):
 *       1) MANIFESTO E OBJECTOS SÓ PARA CONTAS RECONHECIDAS – «manifesto» e «obter» deixam de
 *          passar com conta nula; o público fica reduzido a ping/revisao/versao/acesso_web;
 *       2) SUGESTÃO COM QUOTA E SEM DESTINATÁRIO ARBITRÁRIO – exige conta activa, quota diária
 *          por conta e global, campos validados, neutralização de fórmulas na folha e correio
 *          só para endereços conhecidos (nunca o que o cliente escrever);
 *       3) LIMITE DE TAMANHO DO PEDIDO antes do JSON.parse;
 *       4) ERROS GENÉRICOS COM ID DE CORRELAÇÃO – o detalhe interno fica só no registo do script.
 * 2.14.6: UMA SÓ constante de versão (VERSAO_SCRIPT) e resp() anexa-a a TODAS as respostas;
 *       o programa recusa um script de outra versão com a orientação do passo a dar.
 *       A arquitectura continua a do S-01/S-05/S-06/S-07: contas Web autorizadas pelo programa,
 *       credencial própria (nunca o segredo), permissões aplicadas DO LADO DO SERVIDOR,
 *       quotas com LockService (global + por conta + por destinatário) e números únicos
 *       (nonce) com validade temporal. Não há duas arquitecturas misturadas.
 * 2.14.5 (S-07): PACOTE COERENTE – o script declara a sua versão (VERSAO_SCRIPT) e envia-a em
 *       TODAS as respostas; o programa recusa trabalhar com um script de outra versão e mostra
 *       «O script da nuvem é de outra versão – actualize-o com o código desta versão».
 * 2.14.5 (S-01): CONTAS IDENTIFICADAS NA WEB – cada conta Web assina os pedidos com a SUA
 *       credencial (o «cs» do envelope), nunca com o SEGREDO. O script confirma a credencial na
 *       tabela «contas-web-v1» (publicada pelo programa) e aplica as permissões DO LADO DO
 *       SERVIDOR: Consulta só lê; avisos só para o Administrador com destinatário conhecido
 *       (S-05); assistente só para os perfis autorizados com limite diário por conta (S-06);
 *       cópias só para o Administrador. O SEGREDO continua a servir só o programa de computador.
 * 2.14.5 (S-08): a janela «Código do Script» do programa passa a oferecer «Copiar Código» com o
 *       SEGREDO e o NOTIFICAR já preenchidos, copiados directamente para a área de transferência
 *       SEM aparecerem no ecrã. Para evitar o erro «SEGREDO already declared»: seleccione tudo
 *       (Ctrl+A), apague, confirme que ficou vazio, cole uma só vez.
 * 2.14.3 (pedido 99): durante a TRANSIÇÃO dos computadores antigos (2.10, assinatura v1) pode-se
 *       pôr EXIGIR_V2 = false – o script aceita temporariamente os pedidos antigos e conta-os
 *       («legado»); a acção «revisao» diz ao programa o estado (exigirV2 + contagens).
 *       ORDEM DA TRANSIÇÃO (procedimento completo no LEIA-ME): cópia › script novo com EXIGIR_V2
 *       = false › publicar › esperar por todos os aparelhos › EXIGIR_V2 = true › trocar o segredo
 *       e a chave dos dados › publicar a versão Web.
 * 2.14: segredo rotativo (SEGREDOS_ANTERIORES aceites só durante a troca; apagá-los revoga os pacotes antigos);
 *       números únicos guardados por pasta; o script recusa funcionar
 *       com o segredo de exemplo; acção leve «revisao» (responde da memória rápida, para a sincronização quase
 *       imediata); contadores de utilização diária; gravação de objectos com bloqueio e controlo de versão
 *       (shaBase) para não se perderem alterações feitas ao mesmo tempo.
 * 2.10: versão Web – acção pública «acesso_web», só de leitura, que entrega os envelopes de acesso
 *       (cifrados com a palavra-passe de cada conta). Não entrega dados nem permite escrever.
 *       Depois de colar o código: Implementar › Gerir implementações › Editar › Nova versão.
 * Autor: Alberto Adélia Manhice
 *
 * Guarda os dados do SGRH numa pasta privada do Drive, SEMPRE CIFRADOS pelo programa
 * (o script nunca vê os dados em claro), recebe as sugestões e indica novas versões.
 * Cada pedido é assinado (HMAC-SHA256) com o SEGREDO (computador) ou com a credencial própria
 * da conta (Web); nenhum dos dois viaja pela rede em claro.
 *
 * INSTALAÇÃO – LEIA COM ATENÇÃO (evita o erro «SEGREDO already declared»)
 * 1. Crie uma folha de cálculo (ex.: «SGRH-Marávia – Serviço»); Extensões › Apps Script.
 * 2. NO EDITOR: seleccione TUDO (Ctrl+A), APAGUE, confirme que o editor ficou VAZIO e só depois
 *    COLE UMA SÓ VEZ o código desta versão. Se colar por cima do código antigo, o erro
 *    «SyntaxError: SEGREDO already declared» aparece – a cura é apagar tudo e colar uma vez.
 *    No programa use o botão «Copiar Código»: traz o SEGREDO e o NOTIFICAR já preenchidos e
 *    copia directamente para a área de transferência (o segredo NUNCA aparece no ecrã).
 * 3. Implementar › Nova implementação › Aplicação Web · Executar como: Eu ·
 *    Quem tem acesso: Qualquer pessoa. Autorize (Avançadas › Ir para o projecto › Permitir).
 * 4. No SGRH (Configuração › Sincronização) indique: o ID de implementação (AKfycb…),
 *    o ID da pasta do Drive e o mesmo segredo.
 * 5. Se alterar o código: Implementar › Gerir implementações › Editar › Nova versão.
 */
const VERSAO_SCRIPT = '2.19.0';                // versão do CÓDIGO deste script (mostrada no programa e na Web)
// 2.15.0 (Fase 0.0): VERSÃO DE PROTOCOLO – é o número que os programas conferem. Fica FIXO em 2.14.8
// enquanto o script só ACRESCENTAR acções (nunca mudar nem retirar as antigas). Assim o mesmo script
// serve os programas 2.14.8, 2.14.9, 2.15.0 e seguintes, e com EXIGIR_V2 = false também os
// computadores 2.10 a 2.14.2. A versão real do código vai à parte em «versaoCodigo».
const VERSAO_PROTOCOLO = '2.14.8';             // vai em todas as respostas («versao»); NÃO mudar sem quebrar os programas antigos
const SEGREDO = 'mude-este-segredo';           // igual ao segredo indicado no SGRH
// 2.14 – segredos anteriores ainda aceites durante uma troca de segredo. Quando todos os computadores tiverem
// mudado (ver Sincronização › Segredo), apague-os daqui e publique: os pacotes antigos deixam de funcionar.
const SEGREDOS_ANTERIORES = [];
const NOTIFICAR = 'seu.email@exemplo.com';     // quem recebe o aviso das sugestões
const MANTER_COPIAS = 60;                       // cópias completas a conservar
const EXIGIR_V2 = true;                         // 2.14.3 (pedido 99): durante a transição dos aparelhos com a 2.10 ponha false; quando TODOS tiverem a 2.14.3, volte a true

function doPost(e) {
  try {
    // 2.14.7 (auditoria 14): limite de tamanho ANTES de analisar o corpo – um payload enorme não
    // pode consumir memória/quotas do script
    if (!e || !e.postData || !e.postData.contents || e.postData.contents.length > 12e6) {
      return resp({ ok: false, erro: 'pedido inválido ou demasiado grande (máximo 12 MB)' });
    }
    const d = JSON.parse(e.postData.contents);
    contar('pedidos');
    if (d.accao === 'acesso_web') return acessoWeb();
    if (d.accao === 'google_entrar') return googleEntrar(d);
    if (d.accao === 'portal_codigo') return portalCodigo(d); // 2.16.0: Portal do Funcionário na Internet (público, com código por e-mail)
    if (d.accao === 'senha_pedido') return senhaPedido(d); // 2.18.0: «Esqueceu?» na Web – pedido aos Administradores pelo e-mail de notificações
    if (d.accao === 'portal_obter') return portalObter(d); // 2.15.2: público, mas só devolve dados com um token Google válido e uma ligação feita pela própria conta
    // 2.14 – o script não funciona com o segredo de exemplo; um segredo curto (menos de 24 caracteres) é assinalado
    // ao programa, que recomenda «Trocar o Segredo» (gera um de 48 caracteres)
    if (SEGREDO === 'mude-este-segredo' || SEGREDO.length < 12) return resp({ ok: false, erro: 'o script ainda tem o segredo de exemplo (ou um segredo demasiado curto) – altere SEGREDO e publique uma nova versão' });
    const agora = Math.floor(Date.now() / 1000);
    if (!d.ts || Math.abs(agora - Number(d.ts)) > 900) return resp({ ok: false, erro: 'pedido fora de prazo – acerte o relógio do computador' });
    // 2.11 – assinatura canónica (v2): cobre a acção, o nome, o resumo, a hora, a pasta, a revisão e um
    // número único (não se aceita o mesmo pedido duas vezes). A comparação é feita em tempo constante.
    const c = k => d[k] == null ? '' : String(d[k]);
    const texto2 = ['2', c('accao'), c('nome'), c('sha'), c('ts'), c('pasta'), c('revisaoBase'), c('nonce')].join('|');
    if (d.cs) {
      // 2.14.5 (S-01): pedido da versão Web assinado com a credencial PRÓPRIA da conta («cs»).
      // O script identifica a conta pela tabela «contas-web-v1» e aplica as permissões do servidor.
      if (!igual(hmac(texto2, String(d.cs)), String(d.assinatura2))) return resp({ ok: false, erro: 'assinatura inválida (credencial da conta)' });
      if (!/^[0-9a-f]{16,64}$/.test(c('nonce'))) return resp({ ok: false, erro: 'pedido sem número único' });
      // 2.14.5 (auditoria 3): a marca do número único é atómica (get+put sob a mesma tranca) –
      // dois pedidos iguais chegando ao mesmo tempo nunca passam ambos.
      if (!marcarNonce('n:' + c('pasta').slice(-12) + ':' + d.nonce)) return resp({ ok: false, erro: 'pedido repetido (recusado)' });
      d._web = true;
      d._conta = contaIdentificada(d); // null quando a conta não está (ainda) na tabela
    } else if (d.assinatura2) {
      if (![SEGREDO].concat(SEGREDOS_ANTERIORES).some(sg => igual(hmac(texto2, sg), String(d.assinatura2)))) return resp({ ok: false, erro: 'assinatura inválida (segredo diferente)' });
      if (!/^[0-9a-f]{16,64}$/.test(c('nonce'))) return resp({ ok: false, erro: 'pedido sem número único' });
      // 2.14.5 (auditoria 3): marca atómica do número único (idem)
      if (!marcarNonce('n:' + c('pasta').slice(-12) + ':' + d.nonce)) return resp({ ok: false, erro: 'pedido repetido (recusado)' });
    } else {
      if (EXIGIR_V2) return resp({ ok: false, erro: 'actualize o SGRH-Marávia (2.11 ou posterior) neste computador' });
      contar('legado'); // modo antigo: só se EXIGIR_V2 = false; fica contado para se saber se ainda é preciso
      if (!igual(hmac([d.accao || '', d.nome || '', d.sha || '', d.ts].join('|'), SEGREDO), String(d.assinatura || ''))) return resp({ ok: false, erro: 'assinatura inválida (segredo diferente)' });
    }
    if (d.pasta) lembrarPasta(d.pasta);
    // 2.14.5 (S-01) / 2.14.7 (auditoria 12): permissões do lado do servidor para as contas da Web.
    // PÚBLICO (sem conta): ping, revisao, versao, acesso_web. TUDO O MAIS exige conta reconhecida e activa:
    // manifesto, obter, sugestao, aviso, assistente, guardar, manifesto_guardar, copia.
    if (d._web) {
      const conta = d._conta;
      const consulta = conta && conta.perfil === 'Consulta';
      switch (d.accao) {
        case 'ping': case 'revisao': case 'versao':
          break; // públicos: não devolvem dados (a revisao devolve só números de revisão)
        case 'manifesto': case 'obter': case 'sugestao': case 'aviso': case 'assistente':
          if (!conta) return resp({ ok: false, erro: 'conta não reconhecida pela nuvem – peça ao Administrador para abrir o programa de computador e sincronizar' });
          break; // as regras próprias do aviso, do assistente e da sugestão estão nas respectivas funções
        case 'guardar':
          if (!conta) return resp({ ok: false, erro: 'conta não reconhecida pela nuvem – espere pela próxima sincronização do programa de computador e tente de novo' });
          if (consulta) return resp({ ok: false, erro: 'o perfil «Consulta» só consulta: não grava na nuvem' });
          if (['contas-web-v1', 'correios-v1', 'acesso-web-v1'].indexOf(String(d.nome)) >= 0) return resp({ ok: false, erro: 'esse objecto é gerido pelo programa de computador da instituição' });
          break;
        case 'manifesto_guardar':
          if (!conta) return resp({ ok: false, erro: 'conta não reconhecida pela nuvem – não pode gravar o manifesto' });
          if (consulta) return resp({ ok: false, erro: 'o perfil «Consulta» só consulta: não grava na nuvem' });
          break;
        case 'copia':
          if (!conta || conta.perfil !== 'Administrador') return resp({ ok: false, erro: 'só o Administrador faz cópias de segurança remotas' });
          break;
        case 'google_ligar': case 'google_desligar':
          if (!conta) return resp({ ok: false, erro: 'conta não reconhecida pela nuvem' });
          break;
        default:
          return resp({ ok: false, erro: 'acção não permitida a contas da Web' });
      }
    }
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
      case 'google_ligar': return d._web ? googleLigar(d) : resp({ ok: false, erro: 'só a versão Web liga contas Google' });
      case 'google_desligar': return d._web ? googleDesligar(d) : resp({ ok: false, erro: 'só a versão Web' });
    }
    return resp({ ok: false, erro: 'acção desconhecida' });
  } catch (err) {
    // 2.14.7 (auditoria 14): o pormenor do erro fica SÓ no registo do script; o cliente recebe
    // um erro genérico com um ID de correlação para o apoio
    const cid = Utilities.getUuid();
    try { console.error(cid, err && err.stack || err); } catch (e) { }
    return resp({ ok: false, erro: 'erro interno do script da nuvem – repita mais tarde (código ' + cid.slice(0, 8) + ')' });
  }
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

// ---------------------------------------------------------------- 2.16.0: Portal do Funcionário na Internet
// O programa publica o objecto «portal-v1» (JSON): um pacote por funcionário activo, CIFRADO no programa
// com uma chave derivada do número do BI e da data de nascimento (o script não o consegue abrir), com o
// e-mail da ficha. Para o receber, a pessoa pede um código de 6 algarismos, que vai SÓ para esse e-mail;
// 3 códigos por hora, 5 tentativas por código, 10 minutos de validade. Respostas iguais para BI inexistente.
function portalPacotes() {
  const cache = CacheService.getScriptCache(), c = cache.get('portal_v1');
  if (c) { try { return JSON.parse(c); } catch (e) { } }
  const p = PropertiesService.getScriptProperties().getProperty('PASTA_WEB');
  if (!p) return null;
  const f = ficheiro(sub({ pasta: p }, 'Objectos'), 'portal-v1');
  if (!f) return null;
  const t = f.getBlob().getDataAsString();
  if (t.length < 95000) cache.put('portal_v1', t, 300);
  try { return JSON.parse(t); } catch (e) { return null; }
}
/* 2.18.0: e-mails com aspecto cuidado e assinados pela Repartição. Todos saem pelo e-mail de notificações
   do script (NOTIFICAR). enviarEmail devolve '' se correu bem, ou a causa em português. */
const ASSINATURA = 'Repartição de Recursos Humanos – SDEJT de Marávia';
function notificarConfigurado() { return /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(NOTIFICAR) && NOTIFICAR !== 'seu.email@exemplo.com'; }
function escHtml(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function emailHtml(titulo, paragrafos, destaque) {
  return '<div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #d9e3dd;border-radius:12px;overflow:hidden">' +
    '<div style="background:#13684b;color:#fff;padding:14px 20px;font-size:17px;font-weight:600">SGRH·Marávia</div>' +
    '<div style="padding:20px;color:#1d2b24;font-size:15px;line-height:1.55"><h2 style="margin:0 0 12px;font-size:19px">' + escHtml(titulo) + '</h2>' +
    (destaque ? '<div style="font-size:32px;letter-spacing:6px;font-weight:700;background:#eef6f1;border-radius:10px;padding:14px;text-align:center;margin:14px 0">' + escHtml(destaque) + '</div>' : '') +
    paragrafos.map(function (p) { return '<p style="margin:0 0 10px">' + escHtml(p).replace(/\\n/g, '<br>') + '</p>'; }).join('') +
    '<p style="margin:18px 0 0;color:#46584e">Com os melhores cumprimentos,<br><b>' + escHtml(ASSINATURA) + '</b>' + (notificarConfigurado() ? '<br>' + escHtml(NOTIFICAR) : '') + '</p></div></div>';
}
function enviarEmail(para, assunto, titulo, paragrafos, destaque) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return 'o limite diário de e-mails da conta Google foi atingido – tente amanhã';
    const texto = titulo + '\\n\\n' + (destaque ? destaque + '\\n\\n' : '') + paragrafos.join('\\n\\n') + '\\n\\nCom os melhores cumprimentos,\\n' + ASSINATURA + (notificarConfigurado() ? '\\n' + NOTIFICAR : '');
    const o = { to: para, subject: assunto, body: texto, htmlBody: emailHtml(titulo, paragrafos, destaque), name: 'SGRH-Marávia' };
    if (notificarConfigurado()) o.replyTo = NOTIFICAR;
    MailApp.sendEmail(o);
    return '';
  } catch (err) {
    const t = String(err);
    if (/permission|autoriza|authoriz|script\\.send_mail/i.test(t)) return 'o script ainda não tem autorização para enviar e-mails – abra o script no Google, carregue em «Executar» uma vez e aceite as autorizações';
    if (/invalid\\s+email|destinat|recipient/i.test(t)) return 'o endereço de destino não é válido';
    if (/too many|limit|quota/i.test(t)) return 'o limite diário de e-mails da conta Google foi atingido – tente amanhã';
    return 'o envio falhou: ' + t.slice(0, 160);
  }
}
function mascararEmail(e) { const m = String(e).split('@'); return m.length === 2 ? m[0].slice(0, 2) + '***@' + m[1] : '***'; }
function portalCodigo(d) {
  // 2.18.0 (decisão do Alberto): cada caso tem a sua mensagem – o limite de 3 pedidos por hora trava tentativas em série
  const idx = String(d.idx || '');
  if (!/^[0-9a-f]{64}$/.test(idx)) return resp({ ok: false, erro: 'Os dados indicados não são válidos. Confira o número do BI e a data de nascimento.' });
  const P = portalPacotes(); if (!P || P.activo !== true) return resp({ ok: false, erro: 'O Portal do Funcionário na Internet ainda não está activo. Fale com a ' + ASSINATURA + '.' });
  const cache = CacheService.getScriptCache(), kn = 'pcn:' + idx, n = Number(cache.get(kn) || 0);
  if (n >= 3) return resp({ ok: false, erro: 'Já pediu 3 códigos na última hora. Aguarde uma hora e tente de novo, ou fale com a ' + ASSINATURA + '.' });
  cache.put(kn, String(n + 1), 3600);
  const e = (P.pessoas || {})[idx];
  if (!e) return resp({ ok: false, erro: 'O número do BI não corresponde a nenhum funcionário do cadastro. Confira o número ou fale com a ' + ASSINATURA + '.' });
  if (!e.email) return resp({ ok: false, semEmail: true, erro: 'O seu BI está no cadastro, mas a sua ficha não tem e-mail, por isso não é possível enviar o código. Dirija-se à ' + ASSINATURA + ' para acrescentar o seu e-mail.' });
  const cod = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('pcc:' + idx, JSON.stringify({ c: cod, t: 0 }), 600);
  const falha = enviarEmail(e.email, '[SGRH-Marávia] Código do Portal do Funcionário', 'Código para entrar no Portal do Funcionário',
    ['Use este código no Portal do Funcionário. Vale 10 minutos e só pode ser usado uma vez.', 'Se não foi você a pedir o código, ignore esta mensagem e avise a Repartição de Recursos Humanos.'], cod);
  if (falha) { cache.remove('pcc:' + idx); return resp({ ok: false, erro: 'Não foi possível enviar o código: ' + falha + '.' }); }
  return resp({ ok: true, enviado: true, mensagem: 'Enviámos um código de 6 algarismos para ' + mascararEmail(e.email) + '. Vale 10 minutos. Veja também o lixo electrónico.' });
}
/* 2.18.0: «Esqueceu a palavra-passe?» na Web – o pedido vai a todos os Administradores pelo e-mail de
   notificações. Público, com limite: 3 pedidos por dia por utilizador e 30 por dia no total. */
function senhaPedido(d) {
  const u = String(d.utilizador || '').trim().slice(0, 60), motivo = String(d.motivo || '').trim().slice(0, 400), contacto = String(d.contacto || '').trim().slice(0, 120);
  if (!/^[\\w.@-]{2,60}$/.test(u)) return resp({ ok: false, erro: 'Escreva o seu utilizador (o nome com que entra no SGRH).' });
  if (!notificarConfigurado()) return resp({ ok: false, erro: 'O e-mail de notificações ainda não foi configurado no script da nuvem. Fale directamente com a ' + ASSINATURA + '.' });
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  if (reservarContador('rep_' + u.toLowerCase() + '_' + hoje, 3, 1) < 0) return resp({ ok: false, erro: 'Já enviou 3 pedidos hoje. Os Administradores já foram avisados.' });
  if (reservarContador('rep_total_' + hoje, 30, 1) < 0) return resp({ ok: false, erro: 'Há demasiados pedidos hoje. Fale directamente com a ' + ASSINATURA + '.' });
  const falha = enviarEmail(NOTIFICAR, '[SGRH-Marávia] Pedido de reposição da palavra-passe: ' + u, 'Pedido de reposição da palavra-passe',
    ['O utilizador «' + u + '» pediu, no ecrã de entrada da versão Web, que lhe reponham a palavra-passe.', 'Motivo: ' + (motivo || '–'), 'Contacto deixado: ' + (contacto || '–'), 'Para repor: entre no programa como Administrador › Utilizadores e escolha a conta. Se não reconhece este pedido, ignore-o: nada foi alterado na conta.']);
  if (falha) return resp({ ok: false, erro: 'O pedido não seguiu: ' + falha + '. Fale directamente com a ' + ASSINATURA + '.' });
  return resp({ ok: true, mensagem: 'Pedido enviado aos Administradores do SGRH. Vão contactá-lo depois de repor a palavra-passe.' });
}
function portalObter(d) {
  const idx = String(d.idx || ''), cod = String(d.codigo || '');
  const recusa = resp({ ok: false, erro: 'Código errado ou expirado. Peça um código novo.' });
  if (!/^[0-9a-f]{64}$/.test(idx) || !/^\\d{6}$/.test(cod)) return recusa;
  const cache = CacheService.getScriptCache(), k = 'pcc:' + idx, v = cache.get(k);
  if (!v) return recusa;
  const o = JSON.parse(v);
  if (o.c !== cod) { o.t++; if (o.t >= 5) cache.remove(k); else cache.put(k, JSON.stringify(o), 600); return recusa; }
  cache.remove(k);
  const P = portalPacotes(); const e = P && (P.pessoas || {})[idx];
  if (!e) return recusa;
  return resp({ ok: true, pacote: e.pacote, sal: P.sal, iter: P.iter, instituicao: P.instituicao || '' });
}

// ---------------------------------------------------------------- 2.15.2: entrar com Google (versão Web)
// A conta liga-se ao Google DEPOIS de entrar com a palavra-passe, num aparelho concreto. O navegador
// guarda uma chave própria (que nunca sai do aparelho) e entrega à nuvem só um bloco CIFRADO com essa
// chave. A nuvem devolve esse bloco apenas a quem apresentar um token Google válido da mesma conta
// Google, para o mesmo ID de cliente, e só enquanto a conta do SGRH estiver activa. Sem o aparelho,
// o bloco não serve; sem a conta Google, o aparelho não o recebe.
// 2.17.0 (auditoria 9): o Apps Script não tem verificação de assinaturas RSA; por isso o token é validado
// pelo próprio serviço da Google (tokeninfo confere a assinatura e a validade do lado da Google) e aqui
// conferem-se os campos: emissor, prazo, data de emissão, e-mail verificado, ID de cliente e «sub».
function verificarTokenGoogle(t) {
  t = String(t || '');
  if (t.length < 100 || t.length > 4096) return null;
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(t), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  let o; try { o = JSON.parse(r.getContentText()); } catch (e) { return null; }
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(String(o.iss)) < 0) return null;
  if (!(Number(o.exp) * 1000 > Date.now())) return null;
  if (Number(o.iat) * 1000 > Date.now() + 5 * 60000) return null; // emitido no futuro: recusado
  if (String(o.email_verified) !== 'true') return null;
  if (!/^[0-9]{6,20}-[a-z0-9]{10,64}\\.apps\\.googleusercontent\\.com$/.test(String(o.aud))) return null;
  if (!o.sub) return null;
  return o;
}
function chaveGoogle(sub, dev) { return 'G:' + sha(Utilities.newBlob(String(sub)).getBytes()).slice(0, 32) + ':' + dev; }
function googleLigar(d) {
  const o = verificarTokenGoogle(d.token);
  if (!o) return resp({ ok: false, erro: 'o token Google não é válido (ou expirou) – tente de novo' });
  if (String(o.aud) !== String(d.cliente || '')) return resp({ ok: false, erro: 'o token Google é de outro ID de cliente' });
  // 2.17.0: só se liga a conta Google cujo e-mail verificado é o e-mail do perfil desta conta do SGRH
  // (a tabela publicada pelo programa traz a marca HMAC do e-mail; o script nunca vê os e-mails em claro)
  const conta = contaIdentificada(d);
  if (!conta) return resp({ ok: false, erro: 'conta do SGRH não reconhecida' });
  if (!conta.em) return resp({ ok: false, erro: 'a sua conta do SGRH não tem e-mail no perfil (ou o e-mail repete-se noutra conta): peça ao Administrador máximo para o registar' });
  if (!igual(hmac(String(o.email || '').toLowerCase(), hmac('sgrh-correios-v1', SEGREDO)), conta.em)) return resp({ ok: false, erro: 'o e-mail desta conta Google (' + o.email + ') não é o e-mail do seu perfil no SGRH' });
  const dev = String(d.dev || '');
  if (!/^[0-9a-f]{16,64}$/.test(dev)) return resp({ ok: false, erro: 'aparelho sem identificação' });
  const blob = String(d.blob || '');
  if (!blob || blob.length > 4000) return resp({ ok: false, erro: 'bloco inválido' });
  const pr = PropertiesService.getScriptProperties();
  const pref = chaveGoogle(o.sub, '');
  // no máximo 5 aparelhos por conta Google: retira os mais antigos
  const meus = Object.keys(pr.getProperties()).filter(k => k.indexOf(pref) === 0).map(k => { let v = {}; try { v = JSON.parse(pr.getProperty(k)); } catch (e) { } return { k: k, q: v.quando || '' }; }).sort((a, b) => a.q < b.q ? -1 : 1);
  while (meus.length >= 5) pr.deleteProperty(meus.shift().k);
  pr.setProperty(chaveGoogle(o.sub, dev), JSON.stringify({ aud: o.aud, email: o.email, blob: blob, cid: hmac('sgrh-conta|v1', String(d.cs)), pasta: String(d.pasta || ''), quando: new Date().toISOString() }));
  return resp({ ok: true, email: o.email });
}
function googleEntrar(d) {
  const dev = String(d.dev || '');
  if (!/^[0-9a-f]{16,64}$/.test(dev)) return resp({ ok: false, erro: 'aparelho sem identificação' });
  const cache = CacheService.getScriptCache(), kt = 'gt:' + dev, n = Number(cache.get(kt) || 0);
  if (n >= 10) return resp({ ok: false, erro: 'demasiadas tentativas – aguarde uma hora' });
  cache.put(kt, String(n + 1), 3600);
  const o = verificarTokenGoogle(d.token);
  const recusa = resp({ ok: false, erro: 'esta conta Google não está ligada ao SGRH neste aparelho (ou a ligação foi retirada)' });
  if (!o) return recusa;
  const v = PropertiesService.getScriptProperties().getProperty(chaveGoogle(o.sub, dev));
  if (!v) return recusa;
  let e; try { e = JSON.parse(v); } catch (er) { return recusa; }
  if (String(e.aud) !== String(o.aud)) return recusa;
  // a conta do SGRH tem de continuar activa na tabela publicada pelo programa
  if (e.pasta) { const t = tabelaContas({ pasta: e.pasta }); const c = t && t.contas ? t.contas[e.cid] : null; if (!c || c.a === false) return recusa;
    // 2.17.0: se o e-mail do perfil mudou entretanto (ou foi retirado), a ligação Google deixa de valer
    if (!c.em || !igual(hmac(String(o.email || '').toLowerCase(), hmac('sgrh-correios-v1', SEGREDO)), c.em)) return recusa; }
  return resp({ ok: true, blob: e.blob, email: e.email });
}
function googleDesligar(d) {
  const pr = PropertiesService.getScriptProperties(), cid = hmac('sgrh-conta|v1', String(d.cs));
  let n = 0;
  Object.keys(pr.getProperties()).filter(k => k.indexOf('G:') === 0).forEach(k => { let v = {}; try { v = JSON.parse(pr.getProperty(k)); } catch (e) { } if (v.cid === cid) { pr.deleteProperty(k); n++; } });
  return resp({ ok: true, retiradas: n });
}

// ---------------------------------------------------------------- 2.14.5 (S-01): contas da Web

// contaIdentificada: procura a credencial da conta na tabela «contas-web-v1» (publicada pelo
// programa de computador). Devolve {perfil, acessos, max, a} ou null (conta não registada).
function contaIdentificada(d) {
  const t = tabelaContas(d);
  if (!t || !t.contas) return null;
  const cid = hmac('sgrh-conta|v1', String(d.cs));
  const c = t.contas[cid];
  if (!c) return null;
  if (c.a === false) return null; // conta desactivada: tratada como não reconhecida
  return c;
}

// tabelaContas: lê «contas-web-v1» (cache de 5 minutos; invalidada quando o programa a grava)
function tabelaContas(d) {
  const cache = CacheService.getScriptCache();
  let t = cache.get('cwtab');
  if (t) { try { return JSON.parse(t); } catch (e) { } }
  const f = ficheiro(sub(d, 'Objectos'), 'contas-web-v1');
  if (!f) return null;
  try { t = JSON.parse(f.getBlob().getDataAsString()); } catch (e) { return null; }
  cache.put('cwtab', JSON.stringify(t), 300);
  return t;
}

// correiosConhecidos: lista de HMAC dos endereços registados (S-05). O script confirma o
// destinatário sem ver nenhum correio em claro.
function correiosConhecidos(d) {
  const cache = CacheService.getScriptCache();
  let l = cache.get('crlist');
  if (l) { try { return JSON.parse(l); } catch (e) { } }
  const f = ficheiro(sub(d, 'Objectos'), 'correios-v1');
  if (!f) return { v: 1, l: [] };
  try { l = JSON.parse(f.getBlob().getDataAsString()); } catch (e) { return { v: 1, l: [] }; }
  cache.put('crlist', JSON.stringify(l), 300);
  return l;
}

// enderecoConhecido: NOTIFICAR ou um correio registado (o HMAC comparado em tempo constante)
function enderecoConhecido(d, para) {
  if (para === NOTIFICAR) return true;
  const kCorreios = hmac('sgrh-correios-v1', SEGREDO); // a MESMA derivação que o programa usa
  const marca = hmac(String(para).toLowerCase(), kCorreios);
  const l = (correiosConhecidos(d).l || []);
  for (let i = 0; i < l.length; i++) if (igual(String(l[i]), marca)) return true;
  return false;
}

function igual(a, b) { a = String(a); b = String(b); let r = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return r === 0; }
function hmac(t, sg) { return Utilities.computeHmacSha256Signature(t, sg || SEGREDO).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function sha(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
// 2.14.5 (S-07): TODAS as respostas levam a versão do script, para o programa e para a Web
// conferirem que o pacote é coerente (o programa recusa um script de outra versão)
function resp(o) { o.versao = VERSAO_PROTOCOLO; o.versaoCodigo = VERSAO_SCRIPT; return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function pasta(d) { if (!d.pasta) throw new Error('ID da pasta em falta'); return DriveApp.getFolderById(String(d.pasta).trim()); }
function sub(d, nome) { const p = pasta(d); const it = p.getFoldersByName(nome); while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) return f; } return p.createFolder(nome); } // 2.16.1: ignora pastas no lixo
// 2.16.1 – CAUSA de «ficheiro incompleto ou danificado»: getFilesByName devolve TAMBÉM os ficheiros que
// estão no lixo, e por ordem incerta. Depois de um «guardar» (cria o novo e põe o antigo no lixo), a
// leitura seguinte podia trazer a versão ANTIGA – e, num objecto em várias partes, misturar partes de
// envios diferentes (a autenticação AES-GCM falha). Agora: ignora o lixo e escolhe o mais recente.
function ficheiro(dir, nome) {
  const it = dir.getFilesByName(nome); let m = null;
  while (it.hasNext()) { const f = it.next(); if (f.isTrashed()) continue; if (!m || f.getLastUpdated().getTime() > m.getLastUpdated().getTime()) m = f; }
  return m;
}
// todos os ficheiros com este nome que não estão no lixo (para pôr no lixo os antigos de uma vez)
function ficheirosVivos(dir, nome) { const it = dir.getFilesByName(nome), l = []; while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) l.push(f); } return l; }
function validarNome(n) { if (!/^[A-Za-z0-9._-]{1,80}$/.test(n || '')) throw new Error('nome inválido'); return n; }

// 2.14 – contadores de utilização (memória rápida, não gastam a quota das propriedades)
function hojeTxt() { return Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd'); }
function contar(tipo, n) {
  try { const c = CacheService.getScriptCache(), k = 'q_' + tipo + '_' + hojeTxt(); c.put(k, String(Number(c.get(k) || 0) + (n || 1)), 21600); } catch (e) { }
}

// ---------------------------------------------------------------- 2.14.5 (auditoria 3): quotas atómicas
// Toda a alteração de contadores de quota passa pela tranca do script (LockService.getScriptLock()
// com waitLock e prazo, sempre em try/finally). A reserva é ANULADA (rollback) quando o envio
// falha. Se a tranca não chegar a tempo, o pedido é recusado com «serviço ocupado» – a quota
// nunca é excedida, nem por corrida entre execuções simultâneas.
function comTranca(ms, fn) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(ms);
    return fn();
  } finally { try { lock.releaseLock(); } catch (e) { } }
}
function reservarContador(chave, limite, n) {
  return comTranca(30000, function () {
    const props = PropertiesService.getScriptProperties();
    const actual = Number(props.getProperty(chave) || 0);
    const novo = actual + (n || 1);
    if (limite >= 0 && novo > limite) return -1;
    props.setProperty(chave, String(novo));
    return novo;
  });
}
function anularContador(chave) {
  try {
    comTranca(30000, function () {
      const props = PropertiesService.getScriptProperties();
      const actual = Number(props.getProperty(chave) || 0);
      if (actual > 0) props.setProperty(chave, String(actual - 1));
    });
  } catch (e) { }
}
function marcarNonce(kn) {
  return comTranca(30000, function () {
    const cache = CacheService.getScriptCache();
    if (cache.get(kn)) return false;
    cache.put(kn, '1', 1800);
    return true;
  });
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
// antigos (v1) chegaram hoje.
// 2.14.5 (S-07): devolve a VERSAO_SCRIPT (e resp() repete-a em todas as respostas).
function revisao(d) { return resp({ ok: true, revisao: revAtual(d), quota: contagens(), segredoFraco: SEGREDO.length < 24, exigirV2: EXIGIR_V2, versaoScript: VERSAO_SCRIPT }); }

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
  if (sha(bytes) !== d.sha) return resp({ ok: false, erro: 'objecto corrompido no envio' });
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const dir = sub(d, 'Objectos'), ant = ficheiro(dir, nome);
    if (d.shaBase !== undefined && d.shaBase !== null) {
      const actual = ant ? sha(ant.getBlob().getBytes()) : '';
      if (actual !== String(d.shaBase)) return resp({ ok: true, conflito: true, shaActual: actual });
    }
    const antigos = ficheirosVivos(dir, nome); // 2.16.1: todos os anteriores (podia haver duplicados de execuções simultâneas)
    const novo = dir.createFile(Utilities.newBlob(bytes, 'application/octet-stream', nome));
    antigos.forEach(function (f) { if (f.getId() !== novo.getId()) { try { f.setTrashed(true); } catch (e) { } } });
    if (nome === 'acesso-web-v1') CacheService.getScriptCache().remove('acesso_web'); // 2.14 – contas novas entram logo na versão Web
    // 2.14.5 (S-01): a tabela de contas e os correios conhecidos mudaram – as caches de 5 minutos saem
    if (nome === 'contas-web-v1') CacheService.getScriptCache().remove('cwtab');
    if (nome === 'correios-v1') CacheService.getScriptCache().remove('crlist');
    if (nome === 'portal-v1') CacheService.getScriptCache().remove('portal_v1'); // 2.16.0: Portal na Internet
    return resp({ ok: true });
  } finally { lock.releaseLock(); }
}

function copia(d) {
  const bytes = Utilities.base64Decode(d.conteudo);
  if (sha(bytes) !== d.sha) return resp({ ok: false, erro: 'cópia corrompida no envio' });
  const dir = sub(d, 'Cópias');
  dir.createFile(Utilities.newBlob(bytes, 'application/octet-stream', validarNome(d.nome)));
  const fs = []; const it = dir.getFiles(); while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) fs.push(f); } // 2.16.1: o lixo não conta
  fs.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  fs.slice(MANTER_COPIAS).forEach(f => f.setTrashed(true));
  return resp({ ok: true, ficheiro: d.nome });
}

function sugestao(d) {
  // 2.14.7 (auditoria 13): só contas activas; campos validados; quotas atómicas por conta e global;
  // neutralização de fórmulas; o script escolhe os destinatários (nunca o que o cliente escreveu)
  if (!d._web || !d._conta) return resp({ ok: false, erro: 'a sugestão exige uma conta activa do SGRH' });
  const cid = hmac('sgrh-conta|v1', String(d.cs));
  const cid8 = cid.slice(0, 12);
  const txt = v => String(v == null ? '' : v).replace(/[\\u0000-\\u001f\\u007f]/g, ' ').trim();
  const sug = {
    id: /^[A-Za-z0-9_-]{6,40}$/.test(String(d.id || '')) ? String(d.id) : '',
    instituicao: txt(d.instituicao).slice(0, 120),
    tipo: txt(d.tipo).slice(0, 60),
    modulo: txt(d.modulo).slice(0, 60),
    titulo: txt(d.titulo).slice(0, 200),
    descricao: txt(d.descricao).slice(0, 4000),
    prioridade: ['Baixa', 'Média', 'Alta'].indexOf(txt(d.prioridade)) >= 0 ? txt(d.prioridade) : '',
    autor: txt(d.autor).slice(0, 120),
    email: /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(String(d.email || '')) ? String(d.email).slice(0, 120) : '',
    criadoPor: txt(d.criadoPor).slice(0, 120),
    criadoEm: txt(d.criadoEm).slice(0, 30)
  };
  if (!sug.id || !sug.titulo || !sug.descricao) return resp({ ok: false, erro: 'sugestão incompleta (falta identificador, título ou descrição)' });
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  const nC = reservarContador('sugw_' + cid8 + '_' + hoje, 10, 1);
  if (nC < 0) return resp({ ok: false, erro: 'limite diário de sugestões desta conta atingido (10 por dia)' });
  const n = reservarContador('sugestoes_' + hoje, 50, 1);
  if (n < 0) { anularContador('sugw_' + cid8 + '_' + hoje); return resp({ ok: false, erro: 'limite diário de sugestões atingido – tente amanhã' }); }
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName('Sugestões') || folha(ss, 'Sugestões', ['Recebida em', 'ID', 'Instituição', 'Tipo', 'Módulo', 'Título', 'Descrição', 'Prioridade', 'Nome', 'Correio', 'Utilizador', 'Criada em', 'Estado']);
    const ids = sh.getRange(2, 2, Math.max(1, sh.getLastRow() - 1), 1).getValues().flat();
    if (ids.indexOf(sug.id) >= 0) return resp({ ok: true, duplicada: true });
    // folhaSegura: células que começam por =, +, - ou @ ganham uma plica (evita injecção de fórmulas)
    const fs = v => (/^[=+\\-@]/.test(String(v)) ? "'" + v : v);
    sh.appendRow([new Date(), fs(sug.id), fs(sug.instituicao), fs(sug.tipo), fs(sug.modulo), fs(sug.titulo), fs(sug.descricao), fs(sug.prioridade), fs(sug.autor), fs(sug.email), fs(sug.criadoPor), fs(sug.criadoEm), 'Recebida']);
    // o correio de notificação vai SEMPRE para o NOTIFICAR configurado; o «replyTo» é o endereço
    // do remetente SÓ SE já estiver registado na lista de correios conhecidos
    const replyTo = (sug.email && enderecoConhecido(d, sug.email)) ? sug.email : NOTIFICAR;
    MailApp.sendEmail({ to: NOTIFICAR, subject: '[SGRH-Marávia] Nova sugestão: ' + sug.titulo.slice(0, 120), replyTo: replyTo,
      body: 'Nova sugestão no SGRH-Marávia.\\n\\nTipo: ' + sug.tipo + '\\nMódulo: ' + sug.modulo + '\\nPrioridade: ' + sug.prioridade + '\\nDe: ' + (sug.autor || sug.criadoPor) + '\\n\\n' + sug.descricao });
    // confirmação ao autor SÓ para endereços conhecidos (nunca destinatário arbitrário do cliente)
    if (sug.email && enderecoConhecido(d, sug.email)) enviarEmail(sug.email, '[SGRH-Marávia] Recebemos a sua sugestão', 'Recebemos a sua sugestão', ['Obrigado. A sua sugestão «' + sug.titulo + '» foi recebida e será analisada.']); // 2.18.0: e-mail assinado
    return resp({ ok: true });
  } catch (err) {
    anularContador('sugw_' + cid8 + '_' + hoje);
    anularContador('sugestoes_' + hoje);
    const cidErr = Utilities.getUuid();
    try { console.error(cidErr, err && err.stack || err); } catch (e) { }
    return resp({ ok: false, erro: 'não foi possível registar a sugestão – tente de novo (código ' + cidErr.slice(0, 8) + ')' });
  }
}

// 2.14.5 (S-05) – avisos por correio:
//   · do PROGRAMA DE COMPUTADOR (assinado com o SEGREDO): como antes, para o endereço de que os
//     pedidos de acesso precisam, com o limite global do dia;
//   · da WEB (assinado com a credencial da conta): só o Administrador, para um endereço CONHECIDO
//     (o NOTIFICAR ou um correio registado, confirmado pela lista de HMAC «correios-v1») e com um
//     LIMITE PRÓPRIO POR CONTA (20 por dia, além do limite global de 60).
function aviso(d) {
  const para = String(d.para || '').trim() || NOTIFICAR;
  if (!String(d.para || '').trim() && !notificarConfigurado()) return resp({ ok: false, erro: 'o e-mail de notificações (NOTIFICAR) ainda não foi configurado no script – copie o código de novo em Sincronização › Script e publique uma nova versão' });
  const conferir = sha(Utilities.newBlob(String(d.para || '') + '\\n' + String(d.assunto || '') + '\\n' + String(d.corpo || '')).getBytes());
  if (conferir !== d.sha) return resp({ ok: false, erro: 'aviso alterado no envio' });
  if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(para)) return resp({ ok: false, erro: 'endereço inválido' });
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  let cid8 = '';
  const reservas = []; // 2.14.5 (auditoria 3): reservas a anular se o envio falhar
  try {
    if (d._web) {
      if (!d._conta) return resp({ ok: false, erro: 'conta não reconhecida pela nuvem' });
      if (d._conta.perfil !== 'Administrador') return resp({ ok: false, erro: 'na Web, só o Administrador envia avisos por correio' });
      if (!enderecoConhecido(d, para)) return resp({ ok: false, erro: 'destinatário não conhecido: só contas registadas da instituição ou o endereço de notificação' });
      const cid = hmac('sgrh-conta|v1', String(d.cs)); cid8 = cid.slice(0, 12);
      const limiteConta = Number((tabelaContas(d) || {}).avisoLimite) || 20;
      // 2.14.5 (auditoria 3): reserva atómica da quota POR CONTA
      const nC = reservarContador('avw_' + cid8 + '_' + hoje, limiteConta, 1);
      if (nC < 0) return resp({ ok: false, erro: 'limite diário de avisos desta conta atingido' });
      reservas.push('avw_' + cid8 + '_' + hoje);
    }
    // 2.14.5 (auditoria 3): reserva atómica da quota GLOBAL do dia
    const n = reservarContador('avisos_' + hoje, 60, 1);
    if (n < 0) return resp({ ok: false, erro: 'limite diário de avisos atingido' });
    reservas.push('avisos_' + hoje);
    const assunto = String(d.assunto || '[SGRH-Marávia] Aviso').slice(0, 200);
    const falha = enviarEmail(para, assunto, assunto.replace(/^\\[SGRH-Marávia\\]\\s*/, ''), String(d.corpo || '').slice(0, 8000).split(/\\n\\n+/));
    if (falha) { reservas.forEach(k => anularContador(k)); return resp({ ok: false, erro: falha }); }
    return resp({ ok: true, conta: cid8 ? 'web' : 'computador', quota: MailApp.getRemainingDailyQuota(), notificar: notificarConfigurado() ? mascararEmail(NOTIFICAR) : '' });
  } catch (err) {
    // 2.14.5 (auditoria 3): o envio falhou (ou a tranca não chegou a tempo) – a reserva é anulada
    reservas.forEach(k => anularContador(k));
    if (/lock|tranca|Lock/i.test(String(err))) return resp({ ok: false, erro: 'o serviço da nuvem está ocupado – tente de novo dentro de um minuto' });
    return resp({ ok: false, erro: 'o envio do aviso falhou – a reserva do limite foi anulada' });
  }
}

// 2.14.5 (S-06) – assistente na Web: limite diário POR CONTA (30, além do total de 300) e só para
// os perfis autorizados (configurados pelo Administrador máximo no programa e publicados na
// tabela «contas-web-v1»); do programa de computador mantém-se como estava.
function assistente(d) {
  const props = PropertiesService.getScriptProperties();
  const chave = (props.getProperty('GEMINI_CHAVE') || '').trim();
  if (!chave) return resp({ ok: false, erro: 'assistente não configurado (falta a GEMINI_CHAVE nas propriedades do script)' });
  const conferir = sha(Utilities.newBlob(String(d.pergunta || '') + '\\n' + String(d.pagina || '')).getBytes());
  if (conferir !== d.sha) return resp({ ok: false, erro: 'pergunta alterada no envio' });
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'yyyy-MM-dd');
  let cid8 = '';
  const reservas = []; // 2.14.5 (auditoria 3): reservas a anular se o assistente não responder
  if (d._web) {
    if (!d._conta) return resp({ ok: false, erro: 'conta não reconhecida pela nuvem' });
    const t = tabelaContas(d) || {};
    const perfis = t.assistPerfis && t.assistPerfis.length ? t.assistPerfis : ['Administrador', 'Técnico de RH', 'Técnico Sénior'];
    if (perfis.indexOf(String(d._conta.perfil)) < 0) return resp({ ok: false, erro: 'o seu perfil não tem o assistente autorizado – peça ao Administrador máximo' });
    const cid = hmac('sgrh-conta|v1', String(d.cs)); cid8 = cid.slice(0, 12);
    const limiteConta = Number(t.assistLimite) || 30;
    // 2.14.5 (auditoria 3): reserva atómica da quota POR CONTA
    const nC = reservarContador('assw_' + cid8 + '_' + hoje, limiteConta, 1);
    if (nC < 0) return resp({ ok: false, erro: 'limite diário de perguntas desta conta atingido – tente amanhã' });
    reservas.push('assw_' + cid8 + '_' + hoje);
  }
  // 2.14.5 (auditoria 3): reserva atómica da quota GLOBAL do dia
  const n = reservarContador('assist_' + hoje, 300, 1);
  if (n < 0) return resp({ ok: false, erro: 'limite diário de perguntas atingido – tente amanhã' });
  reservas.push('assist_' + hoje);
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
  let ultimo = 0;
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
      if (modelo !== preferido) props.setProperty('GEMINI_MODELO', modelo); // passa a usar o que funcionou
      return resp({ ok: true, modelo: modelo, resposta: t.map(p => p.text || '').join('').trim() || 'Sem resposta.' });
    }
    if (ultimo === 400 || ultimo === 401 || ultimo === 403) break; // problema da chave ou do pedido
    }
  } catch (err) {
    // 2.14.5 (auditoria 3): falha de rede no UrlFetch – a reserva das quotas é anulada (rollback)
    reservas.forEach(k => anularContador(k));
    const cidErr = Utilities.getUuid();
    try { console.error(cidErr, err && err.stack || err); } catch (e) { }
    return resp({ ok: false, erro: 'o assistente não respondeu – tente de novo (código ' + cidErr.slice(0, 8) + ')' });
  }
  // 2.14.5 (auditoria 3): sem resposta útil, a reserva das quotas é anulada (rollback)
  reservas.forEach(k => anularContador(k));
  return resp({ ok: false, erro: 'o assistente não respondeu (' + ultimo + ')' + (ultimo === 503 || ultimo === 429 ? ' – o serviço está ocupado, tente daqui a um minuto' : '') });
}

function limparContadores(props, hoje) {
  try {
    const todas = props.getProperties();
    Object.keys(todas).forEach(k => { if ((/^assist_|^avisos_|^assw_|^avw_|^sugw_|^sugestoes_/).test(k) && k.slice(-10) < hoje) props.deleteProperty(k); });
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
R.codigoAppsScriptPreenchido = (segredo, notificar) => {
  let c = R.codigoAppsScript();
  if (segredo && typeof segredo === 'string' && segredo.length >= 12) c = c.replace("const SEGREDO = 'mude-este-segredo';", 'const SEGREDO = ' + JSON.stringify(segredo) + ';');
  if (notificar && typeof notificar === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(notificar)) c = c.replace("const NOTIFICAR = 'seu.email@exemplo.com';", 'const NOTIFICAR = ' + JSON.stringify(notificar) + ';');
  return c;
};

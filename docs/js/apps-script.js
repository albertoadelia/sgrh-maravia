/* SGRH-Marávia 2.14.8 – código do serviço de sincronização (script publicado como aplicação Web) */
'use strict';
R.codigoAppsScript = () => `/**
 * SGRH-Marávia 2.21.0 – Serviço de sincronização e cópias (Apps Script)
 * 2.21.0: só ACRESCENTA (o protocolo continua 2.14.8 e os programas 2.14.8 a 2.20.0 continuam a funcionar):
 *       1) pastas «Objectos»/«Estado» em DUPLICADO (criadas por duas execuções ao mesmo tempo) já não
 *          escondem objectos – a leitura procura em todas e a escrita vai sempre para a mais antiga;
 *          a criação da pasta passa a ser feita sob tranca;
 *       2) acção «apagar» (só o programa de computador): põe no lixo os objectos substituídos há mais de
 *          24 horas (o programa 2.21.0 já não reescreve objectos: cada envio vai para um objecto novo);
 *       3) acção «saude»: quantas pastas «Objectos»/«Estado» existem e quantos objectos (diagnóstico).
 * 2.18.0: e-mails assinados (enviarEmail), mensagens próprias no Portal, «Esqueceu?» da Web (senha_pedido).
 * 2.20.0: e-mails com emblema, cores do SGRH, botão de acção e rodapé assinado; Portal com Transferidos e Aposentados.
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
const VERSAO_SCRIPT = '2.21.0';                // versão do CÓDIGO deste script (mostrada no programa e na Web)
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
      case 'apagar': return d._web ? resp({ ok: false, erro: 'acção não permitida a contas da Web' }) : apagar(d); // 2.21.0
      case 'saude': return d._web ? resp({ ok: false, erro: 'acção não permitida a contas da Web' }) : saude(d); // 2.21.0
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
/* 2.20.0: TODAS as mensagens com o mesmo desenho – emblema da República, cores do SGRH, título, destaque,
   botão de acção (só para o endereço FIXO do site, nunca um endereço vindo do pedido) e rodapé assinado. */
const SITE_SGRH = 'https://albertoadelia.github.io/sgrh-maravia/'; // endereço do site da Repartição (GitHub Pages)
const EMBLEMA_PNG_B64 = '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';
function emblemaBlob() { try { return Utilities.newBlob(Utilities.base64Decode(EMBLEMA_PNG_B64), 'image/png', 'emblema.png'); } catch (e) { return null; } }
function botaoSeguro(accao) {
  if (!accao || !accao.texto) return null;
  const url = accao.url === 'portal' ? SITE_SGRH + 'portal.html' : SITE_SGRH; // só o site fixo da Repartição
  return { texto: String(accao.texto).slice(0, 60), url: url };
}
function emailHtml(titulo, paragrafos, destaque, accao) {
  const b = botaoSeguro(accao);
  const hoje = Utilities.formatDate(new Date(), 'GMT+2', 'dd/MM/yyyy');
  return '<div style="background:#eef3f0;padding:24px 10px;font-family:Segoe UI,Arial,sans-serif">' +
    '<div style="max-width:580px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #d9e3dd">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#13684b"><tr>' +
    '<td style="padding:14px 18px;width:52px"><img src="cid:emblema" width="44" height="47" alt="Emblema da República de Moçambique" style="display:block"></td>' +
    '<td style="padding:14px 18px 14px 0;color:#fff"><div style="font-size:17px;font-weight:700">SGRH·Marávia</div><div style="font-size:12.5px;opacity:.9">Serviço Distrital de Educação, Juventude e Tecnologia de Marávia</div></td></tr></table>' +
    '<div style="height:4px;background:linear-gradient(90deg,#f2b705,#13684b)"></div>' +
    '<div style="padding:22px 24px;color:#1d2b24;font-size:15px;line-height:1.6"><h2 style="margin:0 0 14px;font-size:20px;color:#0f4f39">' + escHtml(titulo) + '</h2>' +
    (destaque ? '<div style="font-size:32px;letter-spacing:6px;font-weight:700;background:#eef6f1;border:1px dashed #13684b;border-radius:10px;padding:14px;text-align:center;margin:14px 0;color:#0f4f39">' + escHtml(destaque) + '</div>' : '') +
    paragrafos.map(function (p) { return '<p style="margin:0 0 12px">' + escHtml(p).replace(/\\n/g, '<br>') + '</p>'; }).join('') +
    (b ? '<p style="margin:20px 0 6px"><a href="' + escHtml(b.url) + '" style="display:inline-block;background:#13684b;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:9px">' + escHtml(b.texto) + '</a></p>' : '') +
    '</div><div style="padding:16px 24px;background:#f6f9f7;border-top:1px solid #e3ebe6;color:#46584e;font-size:13px;line-height:1.5">' +
    'Com os melhores cumprimentos,<br><b>' + escHtml(ASSINATURA) + '</b>' + (notificarConfigurado() ? '<br>' + escHtml(NOTIFICAR) : '') +
    '<br><span style="color:#6b7c72;font-size:12px">Mensagem enviada pelo SGRH-Marávia em ' + hoje + '. Se não reconhece este pedido, ignore-a e avise a Repartição.</span></div></div></div>';
}
// tira a assinatura que já vinha no corpo (o rodapé assina sempre)
function semAssinatura(pars) { return pars.filter(function (p, i) { return !(i === pars.length - 1 && /^(Com os melhores cumprimentos,?\\s*)?Reparti[çc][ãa]o de Recursos Humanos\\.?$/i.test(String(p).trim())); }); }
function enviarEmail(para, assunto, titulo, paragrafos, destaque, accao, opcoes) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return 'o limite diário de e-mails da conta Google foi atingido – tente amanhã';
    paragrafos = semAssinatura(paragrafos || []);
    const b = botaoSeguro(accao);
    const texto = titulo + '\\n\\n' + (destaque ? destaque + '\\n\\n' : '') + paragrafos.join('\\n\\n') + (b ? '\\n\\n' + b.texto + ': ' + b.url : '') + '\\n\\nCom os melhores cumprimentos,\\n' + ASSINATURA + (notificarConfigurado() ? '\\n' + NOTIFICAR : '');
    const o = { to: para, subject: assunto, body: texto, htmlBody: emailHtml(titulo, paragrafos, destaque, accao), name: 'SGRH-Marávia' };
    const em = emblemaBlob(); if (em) o.inlineImages = { emblema: em };
    if (opcoes && opcoes.replyTo) o.replyTo = opcoes.replyTo; else if (notificarConfigurado()) o.replyTo = NOTIFICAR;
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
  // 2.20.0 (decisão do Alberto): Transferidos e Aposentados entram; Falecidos não – os familiares vão à Repartição
  if (e.estado === 'falecido') return resp({ ok: false, estado: 'falecido', erro: 'Esta ficha está registada no cadastro como de um funcionário falecido, por isso o Portal não mostra os dados. Os familiares devem dirigir-se à Repartição de Recursos Humanos do SDEJT de Marávia.' });
  if (e.estado === 'inactivo') return resp({ ok: false, estado: 'inactivo', erro: 'A ficha deste BI não está activa no cadastro (por exemplo, por exoneração, demissão, rescisão ou abandono), por isso o Portal não mostra os dados. Dirija-se à Repartição de Recursos Humanos do SDEJT de Marávia.' });
  if (e.estado === 'incompleto') return resp({ ok: false, estado: 'incompleto', erro: 'O seu BI está no cadastro, mas a ficha não tem a data de nascimento, que é a chave do Portal. Dirija-se à ' + ASSINATURA + ' para completar a ficha.' });
  if (!e.email) return resp({ ok: false, semEmail: true, erro: 'O seu BI está no cadastro, mas a sua ficha não tem e-mail, por isso não é possível enviar o código. Dirija-se à ' + ASSINATURA + ' para acrescentar o seu e-mail.' });
  const cod = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('pcc:' + idx, JSON.stringify({ c: cod, t: 0 }), 600);
  const falha = enviarEmail(e.email, '[SGRH-Marávia] Código do Portal do Funcionário', 'Código para entrar no Portal do Funcionário',
    ['Use este código no Portal do Funcionário. Vale 10 minutos e só pode ser usado uma vez.', 'Se não foi você a pedir o código, ignore esta mensagem e avise a Repartição de Recursos Humanos.'], cod, { texto: 'Abrir o Portal do Funcionário', url: 'portal' });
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
    ['O utilizador «' + u + '» pediu, no ecrã de entrada da versão Web, que lhe reponham a palavra-passe.', 'Motivo: ' + (motivo || '–'), 'Contacto deixado: ' + (contacto || '–'), 'Para repor: entre no programa como Administrador › Utilizadores › Pedidos e escolha a conta. Se não reconhece este pedido, ignore-o: nada foi alterado na conta.'], '', { texto: 'Abrir o SGRH-Marávia' });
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
  if (!e || !e.pacote) return recusa; // 2.20.0: as fichas com «estado» não têm pacote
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
// 2.21.0: CAUSA possível de «objecto … inexistente na nuvem» – duas execuções ao mesmo tempo (primeira
// sincronização de dois aparelhos) criavam DUAS pastas «Objectos»; cada leitura escolhia uma pela ordem
// incerta do Drive e não via os objectos gravados na outra. Agora: a escrita vai sempre para a pasta
// mais antiga, a leitura procura em todas e a criação é feita sob tranca (com nova procura lá dentro).
function subs(d, nome) {
  const p = pasta(d), it = p.getFoldersByName(nome), l = [];
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) l.push(f); } // 2.16.1: ignora pastas no lixo
  l.sort(function (a, b) { return a.getDateCreated().getTime() - b.getDateCreated().getTime(); });
  return l;
}
function sub(d, nome) {
  const l = subs(d, nome); if (l.length) return l[0];
  // sem tranca aqui (quem chama pode já ter a tranca do script): cria e volta a procurar – se outra execução
  // criou outra ao mesmo tempo, todas passam a usar a mais antiga
  pasta(d).createFolder(nome);
  return subs(d, nome)[0];
}
// ficheiro com este nome em QUALQUER das pastas com o nome dado (a mais recente vence)
function ficheiroEmTodas(d, nomePasta, nome) {
  let m = null;
  subs(d, nomePasta).forEach(function (dir) { const f = ficheiro(dir, nome); if (f && (!m || f.getLastUpdated().getTime() > m.getLastUpdated().getTime())) m = f; });
  return m;
}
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
  const f = ficheiroEmTodas(d, 'Estado', 'manifesto.bin'); // 2.21.0: todas as pastas «Estado»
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
  const f = ficheiroEmTodas(d, 'Objectos', validarNome(d.nome)); // 2.21.0: todas as pastas «Objectos»
  if (!f) return resp({ ok: true, conteudo: '' });
  return resp({ ok: true, conteudo: Utilities.base64Encode(f.getBlob().getBytes()) });
}

// 2.21.0: põe no lixo do Drive os objectos que o programa já substituiu (lista assinada pelo resumo «sha»).
// Só nomes aleatórios de objectos (32 hexadecimais, com «.n» das partes) – nunca envelopes, listas ou o manifesto.
function apagar(d) {
  const l = Array.isArray(d.lista) ? d.lista.map(String) : [];
  if (!l.length || l.length > 1000) return resp({ ok: false, erro: 'lista inválida' });
  if (sha(Utilities.newBlob(l.join('\\n')).getBytes()) !== String(d.sha)) return resp({ ok: false, erro: 'lista corrompida no envio' });
  if (!l.every(function (n) { return /^[0-9a-f]{32}(\\.[0-9]{1,3})?$/.test(n); })) return resp({ ok: false, erro: 'nome de objecto inválido' });
  let n = 0;
  subs(d, 'Objectos').forEach(function (dir) { l.forEach(function (nome) { ficheirosVivos(dir, nome).forEach(function (f) { try { f.setTrashed(true); n++; } catch (e) { } }); }); });
  return resp({ ok: true, apagados: n });
}
// 2.21.0: diagnóstico leve – pastas duplicadas e n.º de objectos (sem nomes nem conteúdos)
function saude(d) {
  const po = subs(d, 'Objectos'), pe = subs(d, 'Estado');
  const conta = function (dir) { let n = 0; const it = dir.getFiles(); while (it.hasNext() && n < 20000) { const f = it.next(); if (!f.isTrashed()) n++; } return n; };
  return resp({ ok: true, pastasObjectos: po.length, pastasEstado: pe.length, objectos: po.map(conta), revisao: revAtual(d) });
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
    const fSug = enviarEmail(NOTIFICAR, '[SGRH-Marávia] Nova sugestão: ' + sug.titulo.slice(0, 120), 'Nova sugestão: ' + sug.titulo.slice(0, 120),
      ['Tipo: ' + sug.tipo + ' · Módulo: ' + sug.modulo + ' · Prioridade: ' + sug.prioridade, 'De: ' + (sug.autor || sug.criadoPor), sug.descricao], '', { texto: 'Abrir o SGRH-Marávia' }, { replyTo: replyTo }); // 2.20.0: com o mesmo desenho
    if (fSug) throw new Error(fSug);
    // confirmação ao autor SÓ para endereços conhecidos (nunca destinatário arbitrário do cliente)
    if (sug.email && enderecoConhecido(d, sug.email)) enviarEmail(sug.email, '[SGRH-Marávia] Recebemos a sua sugestão', 'Recebemos a sua sugestão', ['Obrigado. A sua sugestão «' + sug.titulo + '» foi recebida e será analisada.']); // 2.18.0: e-mail assinado; 2.20.0: novo desenho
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
    const falha = enviarEmail(para, assunto, assunto.replace(/^\\[SGRH-Marávia\\]\\s*/, ''), String(d.corpo || '').slice(0, 8000).split(/\\n\\n+/), '', { texto: 'Abrir o SGRH-Marávia' }); // 2.20.0: botão para o site fixo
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

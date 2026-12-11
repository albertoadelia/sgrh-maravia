/* SGRH-Marávia 2.3 – Actualizações do programa e «O que há de novo». Autor: Alberto Adélia Manhice
   O programa procura versões novas na pasta da sincronização (logo ao abrir e ao entrar, e de 6 em 6 horas). Só instala
   versões assinadas com a chave de publicação do Administrador máximo e com o SHA-256 conferido. */
'use strict';

/* Registo de alterações (aparece em «O que há de novo», mesmo sem Internet) */
R.NOVIDADES = [
  {
    v: '2.21.0', d: '2026-12-11', novidades: [
      'Sincronização: um ficheiro em falta ou danificado na nuvem («objecto … inexistente na nuvem», «cipher: message authentication failed») já não impede a sincronização de concluir. Era a causa dos «zeros» (última sincronização «–», revisão remota 0) nos computadores novos. O que não abriu fica por receber e é mostrado na página Sincronização.',
      'Auto-reparação da nuvem: quando um aparelho não consegue abrir um objecto, deixa a avaria registada na nuvem e os computadores que têm esse mesmo conteúdo reenviam-no sozinhos. «Reparar a Nuvem» pode agora conferir também os ficheiros (anexos, fotografias, Biblioteca).',
      'Cada envio vai para um objecto novo na nuvem (antes reescrevia o mesmo, e um envio interrompido deixava partes misturadas). Os objectos substituídos vão para o lixo do Drive 24 horas depois.',
      'Aparelhos Ligados: o programa e a versão Web deixam de apagar os registos um do outro; os aparelhos Web aparecem como «conta Web» (não usam o segredo) e já não contam para o aviso «não revogue o antigo». Mensagem clara quando um programa leva um segredo que o script já não aceita.',
      'Script da nuvem 2.21.0 (actualize-o): pastas «Objectos»/«Estado» duplicadas já não escondem objectos; acções novas «apagar» e «saude».'
    ]
  },
  {
    v: '2.20.0', d: '2026-12-09', novidades: [
      'Fichas de avaliação: o editor mostra o modelo (SIGEDAP anual, Docente 2002 em três períodos, SAD 2026 semestral só a partir de 2027); mudar o modelo converte as notas e pode desfazer-se; as fichas que ficaram no modelo semestral antes de 2027 são assinaladas e corrigem-se uma a uma ou em lote.',
      'Leitura das fichas: todas as páginas (antes só 4), os nomes e as datas do avaliado, do avaliador e de quem homologa, conferência lado a lado (folha à esquerda, notas à direita) e «Limpar e refazer a leitura». «Extrair Fichas Anexadas» mostra cada ficha antes de a ler e faz o balanço no fim. O assistente aceita PDF.',
      'Portal do Funcionário: entram também os Transferidos e os Aposentados (com o mesmo controlo por BI e código); para os Falecidos, o Portal pede aos familiares que se dirijam à Repartição de Recursos Humanos. Botões «Voltar» e «Iniciar sessão», estado do processo e anexos para ver e descarregar.',
      'Avisos que levam ao sítio certo (por exemplo, aos pedidos para repor a palavra-passe) e Centro de Notificações redesenhado, agrupado por dia, com filtros e botão «Abrir». E-mails com o desenho do SGRH (actualize o script da nuvem para a 2.20.0).',
      '«Publicar uma Versão Nova»: o envio continua num cartão no canto, sem prender a janela. Botão «Entrar com o Google» com o desenho do programa.',
      'Windows Hello: o botão «Desbloquear com Windows Hello» volta a aparecer no ecrã de bloqueio (a causa era o próprio bloqueio recusar a pergunta). Fotografias da instituição (até 5) no ecrã de entrada e de bloqueio.',
      'Reciclagem: abre o próprio ficheiro apagado. Pré-visualização antes de guardar Word e PDF em todo o lado. Word com páginas largas sem cortes; Excel com rolagem horizontal e separadores das folhas em baixo.',
      '«Documentos Emitidos» no menu. Remunerações: atalhos na ficha para emitir recibo, declaração de rendimentos, extracto e declaração para crédito; impacto orçamental ao longo do tempo (mês de efeito, 13.º proporcional, horizonte).',
      'Web: Remunerações já aparecem nas contas criadas ou editadas na Web; a Biblioteca abre os documentos com nomes acentuados; o site actualiza-se sozinho (sem ficar preso na versão antiga); a Coerência do Pacote lê a versão realmente publicada; Cópias de Segurança explicadas.',
      'Mensagens: as imagens enviadas pelo computador passam a abrir na Web (chave compatível) e as que ficaram por enviar seguem na sincronização seguinte.',
      'Ajuda: visita guiada sobre o próprio ecrã na primeira entrada; marca «Novo» no menu nas páginas que mudaram desde a sua última entrada; Guião do Utilizador com capítulos e imagens novos.',
      'Pesquisa do topo redesenhada: funcionários, escolas e páginas em grupos, a parte encontrada realçada, teclado (↑ ↓ Enter Esc) e pesquisas recentes. Animações discretas nas listas e nos separadores (desligam-se com «Reduzir animações»).'
    ]
  },
  {
    v: '2.19.0', d: '2026-12-08', novidades: [
      'Ecrã de bloqueio: desbloquear com a palavra-passe, o PIN deste aparelho, o Windows Hello ou a conta Google associada (a confirmação do Google só serve para a mesma conta, uma vez, durante 5 minutos).',
      'Bloqueio programado a horas certas (Configuração › Segurança da Sessão, por exemplo 12:30, 15:30), além do bloqueio por inactividade (30 minutos por omissão) e do cadeado/Ctrl+L.',
      'Imagens mais leves ao anexar (até 2000 px, JPEG) – os processos de 800 funcionários cabem na conta Google.',
      'Processo individual: o tipo de documento escolhe-se primeiro e o documento obrigatório correspondente fica marcado no índice do processo.',
      '«Ver o Portal» na ficha do funcionário (Administrador): o Portal tal como o funcionário o vê, com aviso quando a ficha não tem e-mail.',
      'Web: descarregar o programa para Windows publicado na nuvem (conferido pelo SHA-256). Imagens das mensagens na Web: já não dizem «não disponível» antes de chegarem.',
      'Plano de formação: carregar do Excel (escola, acção, horas, participantes, estado). Listas longas com rolagem própria; Sincronização em grelha.',
    ]
  },
  {
    v: '2.18.0', d: '2026-12-08', novidades: [
      'Fichas de avaliação: o modelo é reconhecido pela estrutura impressa da folha (grupos, critérios e fórmulas), não só pelo título; qualquer modelo pode ser usado em qualquer ano. Entrou a folha de 200 pontos dos docentes (Resolução n.º 10/2002), com os textos oficiais de cada indicador.',
      'Nomes curtos dos modelos: Docente 2002, Docente 2019, SIGEDAP Técnico, SIGEDAP Apoio, SIGEDAP Chefia, SAD 2026. O SAD 2026 só é proposto a partir de 2027.',
      'Ano avaliado: escolhe-se numa lista (ou escreve-se); se já é conhecido, não se pergunta; se a folha o mostra no «Período de avaliação», vem proposto.',
      '«Ler a ficha inteira»: notas (o número escrito à mão), comentários do avaliado e do avaliador, recomendações, datas das assinaturas e homologação; a classificação recalculada é comparada com a escrita na folha.',
      'Tabela de avaliações: colunas que se adaptam ao modelo, avaliador, homologação e indicação de comentários. Radar do desempenho por ano, com comparação de dois anos.',
      'Portal do Funcionário: cada caso tem a sua mensagem (BI desconhecido, ficha sem e-mail, limite de pedidos, falta de autorização do script). E-mails com bom aspecto e assinados pela Repartição de Recursos Humanos.',
      '«Esqueceu?» na Web: o pedido segue pelo script da nuvem para os Administradores. Sincronização › Estado: ensaio do envio de e-mails, com a causa exacta quando falha.',
      'Word fiel dentro do programa e da Web (tabelas, cabeçalhos, imagens e páginas). Word antigo (.doc): convertido para PDF pelo Word do computador, sem abrir janelas; sem Word, mostra-se o texto.',
      'Reciclagem: pré-visualizar o documento ou o ficheiro antes de repor ou eliminar definitivamente, com nomes de campos que se entendem.',
      'Separadores da ficha: a página deixa de saltar para cima e o separador escolhido fica à vista. Caixa de anexos com três botões claros. Janelas que fecham com um movimento curto. Cinzentos mais legíveis.',
    ]
  },
  {
    v: '2.17.0', d: '2026-12-08', novidades: [
      '«Failed to fetch» e documentos que não abriam: CAUSA ENCONTRADA. A política de segurança das páginas não deixava ler um ficheiro já descarregado nem mostrar um PDF numa moldura (as imagens abriam porque tinham autorização própria). Agora os PDF, Word, Excel e a leitura das fichas abrem no programa, na Web e no telemóvel.',
      'Ecrã de entrada compacto: data com maiúsculas (Terça-feira, 8 de Dezembro de 2026), um só olho na palavra-passe, «Esqueceu?» junto do campo e, por baixo de Entrar, os botões Google e Portal do Funcionário lado a lado.',
      '«Esqueceu?» envia um pedido aos Administradores (aviso ao entrar e lista em Utilizadores; por correio com a nuvem ligada). A resposta é sempre a mesma, exista ou não a conta.',
      'Entrar com a Google: o botão aparece em todas as contas quando a Google está configurada; só entra a conta cujo e-mail do perfil é o e-mail verificado da conta Google (e único). O e-mail ligado aparece encoberto.',
      'Portal do Funcionário: data de nascimento em dia/mês/ano, formulário mais estreito com uma coluna de ajuda, ícone e contactos da Repartição.',
      'Ícone novo, verde até à margem (telemóvel, computador, Portal e programa), sem a moldura branca.',
      'Sincronização com separadores como os da Configuração; «Acesso e Portal» passou da Configuração para a Sincronização.',
      'Actualização em segundo plano: a versão nova descarrega num cartão no canto, enquanto se trabalha; reinicia-se só quando quiser (ou ao fechar o programa).',
      'Fichas de avaliação: as três fichas do SIGEDAP (Técnico e Administrativo, Apoio Geral, Direcção e Chefia) com os critérios e pesos impressos; o modelo é reconhecido pelo título da própria folha; uma folha trocada é lida como está e gravada no modelo certo da carreira.',
      'Segurança: pastas de dados só para o próprio utilizador (0700/0600), consulta de dados de Saúde registada na Auditoria, actualização adulterada recusada (teste), entrada sem Enter sem revelar contas, Go 1.27.4.'
    ]
  },
  {
    v: '2.16.1', d: '2026-12-08', novidades: [
      'Web: corrigido o «ficheiro incompleto ou danificado» – as chaves das colecções reservadas eram lidas mal na Web e o script da nuvem podia devolver uma versão antiga de um objecto (do lixo do Drive). Actualize o script para a 2.16.1.',
      'Programa: corrigida a «Sessão expirada» ao abrir documentos da Biblioteca e ao extrair fichas anexadas.',
      'Já não aparece «A sua sessão expirou» por trás do ecrã «A preparar este navegador».',
      'Entrada automática: com a palavra-passe certa escrita, entra sozinho (também no ecrã de bloqueio), sem premir Enter.',
      'Windows Hello: desbloqueie com o PIN, o rosto ou a impressão digital do próprio Windows (O Meu Perfil › Activar o Windows Hello). A janela passa a abrir em «localhost»: na primeira vez entra-se de novo.',
      'Configuração: o Google e o Portal já não «desaparecem» quando se grava outro cartão.',
      'Telemóvel: mudar de separador na ficha do funcionário já não volta ao topo.',
      'Troca de tema com uma varredura diagonal que cobre o ecrã todo.',
      'Sincronização: cada cartão no seu separador (Estado, Ligação, Actualizações, Ajuda); aspecto próprio na versão Web.',
      'Anexos: «Melhorar a resolução» também para PDF digitalizados; o digitalizador abre PDF.',
      'Centro de Notificações vivo, com filtros, «há x min» e resumo diário (alertas urgentes e aniversariantes).',
      'Documentos: Declaração de Efectividade (mensal) e Ofício livre com referência, local do destinatário e cópias.',
      'Acessibilidade: «Saltar para o conteúdo», foco visível e nomes nos botões só com ícone.'
    ]
  },
  {
    v: '2.16.0', d: '2026-12-07', novidades: [
      'Corrigida a «Sessão expirada» ao abrir e extrair documentos no programa (a causa era o motor da versão Web a ligar-se dentro do programa).',
      'Nuvem com uma parte danificada: reparada sozinha na sincronização seguinte; um computador novo recebe o resto.',
      'Ecrã de entrada novo, mais bonito no telemóvel: saudação, data, dica do dia e mostrar a palavra-passe.',
      'Arrastar ficheiros para Anexar: escolhe primeiro a categoria e a descrição.',
      'Sincronização com uma só barra; Configuração com o separador «Acesso e Portal».',
      'Monitorização de Segurança com os números clicáveis; Auditoria a toda a largura.',
      'Portal do Funcionário: BI caducado com aviso, endereço editável e, opcionalmente, na Internet com código por e-mail.',
      'Documentos: as duas réguas juntas, «Nº», Parecer | Despacho em duas colunas e numeração própria por tipo de documento.',
      'Regresso depois de uma ausência: resumo das pendências e som suave.'
    ]
  },
  {
    v: '2.15.2', d: '2026-12-07', novidades: [
      'Sobre único (Visão, Missão, Valores e contactos), contactos da instituição em Configuração, botão do assistente que se arrasta.',
      'Menu: grupo «Remunerações e Finanças»; «Emitir em PDF» (recibo e evolução na horizontal); indicadores na Gestão Financeira.',
      'Quadro do Pessoal (2021, educação): lugares aprovados, ocupados, vagos e em excesso por carreira.',
      'Sincronização em quatro separadores: Estado, Ligação, Actualizações e Ajuda (com o guia do Google).',
      'Carreiras: elegibilidade de todos os activos com o estado de cada critério; lista classificativa corrigida (excluía o escalão C); mudança e conversão só com habilitação e sem perda de vencimento.',
      'Avaliação: extracção em lote das fichas anexadas. Todos os anexos abrem no visualizador interno.',
      'Permissões: acessos reservados com prazo, acesso «Importar e Exportar», matriz das permissões; Reciclagem, Auditoria, Sugestões e documentos emitidos mostram a cada um o que é seu.',
      'PIN de desbloqueio deste aparelho; «Continuar com o Google» na versão Web (opção do Administrador máximo).',
      'Portal do Funcionário (consulta com o BI e a data de nascimento, desligado por omissão); Política de Privacidade e Termos públicos.',
      'Interface: avisos empilhados, janelas em gaveta no telemóvel, números animados, páginas acertadas no telemóvel.',
      'Conferir Dados entre Aparelhos: diferenças registo a registo. Juntar fichas repetidas. Monitorização de Segurança.'
    ]
  },
  {
    v: '2.15.0', d: '2026-12-07', novidades: [
      'SINCRONIZAÇÃO: o programa e a Web enviavam à nuvem partes de 18 MB, mas o script só aceita 12 MB. Tudo o que passava de ~9 MB falhava («pedido inválido ou demasiado grande (máximo 12 MB)»): o programa novo ao publicar, as folhas de salário, os anexos grandes. E, como a sincronização pára no primeiro erro, a nuvem e a Web ficavam sem esses dados. As partes passam a ter 6 MB; os ficheiros antigos continuam a ser lidos.',
      'PUBLICAR UMA VERSÃO NOVA: a barra mostra o progresso real – parte X de N, MB enviados, velocidade, tempo que falta e tempo decorrido. Se falhar, a razão aparece no lugar da barra.',
      'SCRIPT DO GOOGLE: um só script serve todas as versões. O script anuncia um «protocolo» fixo (2.14.8) e a versão do código à parte; o programa aceita qualquer script a partir da 2.14.8. Colar o script novo já não desliga os computadores ainda não actualizados.',
      '«SESSÃO EXPIRADA» ao abrir anexos, PDF, Biblioteca ou «Extrair para a Ficha»: dois SGRH-Marávia no mesmo computador (ex.: a versão antiga e a nova) partilhavam o mesmo cookie da sessão e expulsavam-se um ao outro. O cookie passa a levar o número da porta. Cada «sessão expirada» regista agora o motivo no registo do programa.',
      'Web: «Failed to execute atob…» passa a dizer que há um ficheiro incompleto na nuvem e como o reenviar.',
      'Anexar com a categoria «Fotografia»: a digitalização sai em JPEG e um PDF com essa categoria entra como documento (antes: «Não foi possível ler a imagem»).'
    ]
  },
  {
    v: '2.14.9', d: '2026-12-07', novidades: [
      'CORRECÇÃO DE RAIZ: desde a 2.14.7 o programa exige uma confirmação de segurança (CSRF) em todos os pedidos que alteram dados, mas vários botões não a enviavam. Daí vinham a «palavra-passe errada» depois de Bloquear o ecrã, o «Erro 403» em Preparar a Pasta do Site e em todos os «Guardar como» da janela do programa, o «Failed to fetch» na Biblioteca, «a ligação caiu a meio do envio» ao publicar uma versão, e falhas ao anexar, restaurar e importar. A confirmação passa a ser acrescentada num só sítio a TODOS os pedidos; as recusas de segurança mostram a frase em vez de «Erro 403».',
      'Versão Web: «Anexar ao Processo Digital» já não dá Erro 404 (o envio com barra de progresso passa pelo motor da Web); a Coerência do Pacote mostra a versão do script (já não diz «sem resposta»); o aviso «Sem Internet» já não fica preso – com Internet e o Google sem responder, diz isso mesmo; a Auditoria abre sem erro.',
      'Script da nuvem: a versão 2.14.9 aceita o script 2.14.8 que já está colado – NÃO é preciso colar o script de novo. Só depois de todos os computadores estarem na 2.14.9 se pode (se quiser) colar o novo.',
      'Digitalizador novo, ao estilo do CamScanner: visor da câmara com o contorno do documento em tempo real, disparo automático quando o documento fica parado, lanterna, várias páginas seguidas; recorte automático com cantos ajustáveis e lupa; endireitar com perspectiva verdadeira e a proporção real do documento; filtros com miniaturas (Mágico Pro, Iluminar, Melhorado, Cores Vivas, Cinzento, Preto e Branco, Sem Sombras, Poupar Tinta), brilho, contraste e nitidez; PDF no tamanho do documento, A4 ou Carta, ou JPEG.',
      'Menu do utilizador arrumado em dois grupos: «O Meu Perfil» (dados, fotografia, palavra-passe) e «Preferências» (tema, leitura, sons, novidades, visita guiada, guião, instalar).',
      'Gestão de Salários: o 13.º salário (Subsídio de Natal) também aparece com o nome certo na exportação para Excel (aparecia «undefined»).'
    ]
  },
  {
    v: '2.14.8', d: '2026-12-07', novidades: [
      'REVISÃO DE 7 DE DEZEMBRO – fim do erro «O script da nuvem é de outra versão (2.14.8) … versão undefined» no início da sessão: a Web publicada voltou a declarar a sua versão (o campo ficou «undefined» quando a pasta não trazia config-web.js) e o script 2.14.8 volta a ser aceite sem tocar no Google.',
      'Reciclagem na Web: o botão «Ver» (olho) volta a abrir o conteúdo do registo — a rota do detalhe faltava na versão Web.',
      'Pedidos de Acesso: se a lista da nuvem ficar ilegível (ex.: depois de trocar o segredo), o Administrador máximo vê a explicação e um botão «Reiniciar a Lista de Pedidos» — no programa e na versão Web.',
      'Salários e Remunerações: o e-CAF do Subsídio de Natal usa «Mês da Folha: 13» — agora aparece «13.º Salário (Subsídio de Natal)» com nome próprio na comparação por anos, nos gráficos e nos recibos (antes mostrava «undefined»).',
      'Bloqueio do ecrã no telemóvel: o campo da palavra-passe passou a ter o mesmo tratamento do ecrã de entrada (sem capitalização/correção automática) — a palavra-passe certa já não é alterada pelo teclado; e só um «não» real do programa diz «incorrecta».',
      'Menu de Utilizador arrumado: «O Meu Perfil» e «Preferências» separados — o perfil traz dados, fotografia, Google e palavra-passe; as preferências trazem tema, sons, acessibilidade, página inicial, novidades e visita.',
      'Digitalizador com filtros tipo CamScanner: novo filtro «Mágico Pro» (sombras fora, papel branco, traço realçado), botão «Automático (1 toque)» (bordas + recorte + endireitar + filtro + página) e «Rodar» 90°.',
      'Ecrã de entrada da Web arrumado: o link «Configurar a ligação ao Google» e o aviso só aparecem quando a ligação ainda não está configurada neste navegador.',
      'Aviso «Fase de ensaio» retirado do cartão da Versão Web (a versão Web já aplica os limites dos perfis no motor).',
      'Na Web publicada deixam de aparecer os cartões que só existem no computador (publicar versão, pacote de instalação, preparar a pasta do site, chave de cópias) — eram eles que produziam erros como «Erro 403» ou «A ligação ao programa falhou» ao clicá-los; a mensagem de falha de publicação no computador ficou mais clara.',
      'Fim do «Não foi possível iniciar – Erro 404» na versão Web: a pasta do site publicada na Internet passa a ter o motor de dados activo (js/servidor-navegador.js no index.html e detecção automática — se houver programa do computador a responder, ele continua a mandar; se não houver, o navegador atende os pedidos ele próprio).',
      'Configurar o Google ficou simples: no ecrã de entrada da versão Web há agora «Configurar a ligação ao Google (Apps Script)» — cole o URL da aplicação Web (…/exec), teste e entre. O endereço fica guardado neste navegador; as contas com acesso vêm da nuvem.',
      'Menu completo no telemóvel: a regra que escondia o menu lateral quando a barra inferior existia foi retirada — a gaveta «Menu» mostra TODAS as opções (Auditorias, Relatórios, Sincronização…) com rodagem, e a barra inferior sai da frente enquanto a gaveta está aberta.',
      'Ecrã «Não foi possível iniciar» com causas prováveis e botão «Tentar de novo» (no computador: abrir o SGRH-Marávia.exe; no site publicado: publicar todos os ficheiros do .zip).',
      'Versão 2.14.8 no programa, no site publicado e no script do Google (VERSAO_SCRIPT 2.14.8) — volte a colar o script pronto-a-colar e publique «Nova versão» para as três partes voltarem a coincidir.',
    ],
  },
  {
    v: '2.14.7', d: '2026-12-06', novidades: [
      'Correcção integral pós-auditoria (2.14.7): sessões com teto ABSOLUTO de 24 horas (um cookie roubado já não mantém a sessão viva para sempre), todas as outras sessões da conta são encerradas quando a palavra-passe muda e o identificador da sessão é rodado após entrar, desbloquear e alterar a palavra-passe.',
      'Confirmação CSRF em todos os pedidos que alteram dados (cabeçalho X-SGRH-CSRF + cookie duplo): pedidos forjados de outros sítios e ferramentas sem origem deixam de passar; origem estrangeira é sempre recusada.',
      'Auditoria sem dados pessoais: os valores de BI, NUIT, NIB, banco, telefone, correio, endereço e salários ficam mascarados na trilha; «eliminados.jsonl» só guarda o mínimo identificável; o resumo registado pela interface é sanitizado no servidor (sem HTML nem caracteres de controlo).',
      'Anexos confirmados pelos «magic bytes»: um executável disfarçado de PDF/DOCX é recusado; imagens com resolução absurda são bloqueadas antes de qualquer processamento; o mesmo vale para a Biblioteca.',
      'Mapas (GeoJSON) com limites: máximo 30 MB, profundidade e vértices limitados, coordenadas fora do globo recusadas, com mensagens claras.',
      'Chaves de cópias antigas ficam PROTEGIDAS no disco (nunca em claro) e com retenção limitada a 5 cópias / 90 dias.',
      'Script da nuvem 2.14.7: manifesto e objectos só para contas reconhecidas; sugestões com quota diária por conta e sem destinatário arbitrário; limite de 12 MB por pedido; erros genéricos com código de correlação.',
      'Login com Google (novo): o Google confirma a sua identidade e a palavra-passe local continua a abrir os dados cifrados; associação em «O Meu Perfil», Client Secret só no servidor (variáveis de ambiente SGRH_GOOGLE_*).',
      'Menu no telemóvel corrigido: o menu do utilizador abre como folha inferior com TODAS as opções ao alcance (incluindo Terminar a Sessão) e traz o atalho «Auditoria» para quem tem acesso.',
      'Service worker: ficheiros inexistentes devolvem erro (não uma página falsa); CSP completa por cabeçalho HTTP real.',
    ],
  },
  {
    v: '2.14.6', d: '2026-12-05', novidades: [
      'Pesquisa global (126): nova página «Pesquisa Global» no menu Geral que procura por nome, NUIT, número de processo, assunto, título ou texto em funcionários, unidades, movimentos, documentos, mensagens, avaliações, formação, biblioteca e sugestões de uma só vez, respeitando SEMPRE os acessos reservados: Remunerações, Previdência Social e Saúde só aparecem a quem tem autorização, e a Consulta não vê dados de escrita.',
      'Manifesto de release verificável: o pacote passa a trazer o manifesto-release-2.14.6.json com versão, data, plataforma, comandos e hashes SHA-256 reais do EXE, do script da nuvem, da Web, do SBOM e do ZIP; o teste TestManifestoReleaseHashes confere os hashes contra os ficheiros e o TestVersaoCoerente continua a garantir a mesma versão em todas as fontes.',
      'Pacote à prova de falhas: o script que cria o ZIP do código-fonte (scripts/criar_zip_release.py) verifica ANTES de compactar que a árvore está completa (recursos de versão, manifesto, SBOM, script da nuvem igual à Web, LEIA-ME, logs preenchidos) e falha sem compactar se faltar um artefacto obrigatório.',
      'Script da nuvem em passo único: o código entregue (SGRH-Sincronizacao-2.14.6.gs) é gerado da MESMA fonte que a cópia embutida na Web (web/js/apps-script.js), declara a versão em todas as respostas e o programa recusa script de outra versão com a orientação do passo a dar.',
      'Logs de verificação completos: cada log em results/ traz comando exacto, versão, data, hash da árvore, sistema, arquitectura, versão do Go e do Node, duração e exit code; o Google real e o restauro remoto ficam marcados como NÃO EXECUTADO quando não há pasta de ensaio autorizada, sem confundir o simulador com produção.',
    ]
  },
  {
    v: '2.14.5', d: '2026-12-04', novidades: [
      'Segurança (S-05/S-06): na Web, os avisos por correio são só para o Administrador e para endereços conhecidos, com limite próprio por conta; o assistente passa a ter limite diário por conta e perfis autorizados configuráveis pelo Administrador máximo.',
      'Pacote coerente (S-07): o programa recusa um script da nuvem de outra versão e explica o passo a dar; a Web publicada mostra a sua versão e confere o envelope e o script.',
      'Script sem erros de colagem (S-08): «Copiar Código» traz o SEGREDO e o NOTIFICAR já preenchidos, sem os mostrar no ecrã, e as instruções dizem como evitar o erro «SEGREDO already declared».',
      'Envelope Web reforçado (R-01/R-04): o envelope das contas Web deixa de levar a chave-mestra nem o segredo; leva a chave geral e a credencial própria de cada conta; os envelopes antigos (v3) são substituídos na primeira sincronização.',
      'Telemóvel (116–119, 121): ícones e páginas revistas, assistente acima da barra de baixo, posição de deslocamento guardada por separador da ficha, aviso de nova versão no service worker e Sincronização com separadores distintos.',
    ]
  },
  {
    v: '2.14.3', d: '2026-12-04', novidades: [
      'Progressão, Promoção e Aposentação (111): quem está falecido, aposentado, exonerado, demitido ou desligado sai das listas de elegíveis; os casos com dados contraditórios aparecem à parte para revisão.',
      'Conferir Dados entre Aparelhos (112): nova página para o Administrador comparar as contagens e os identificadores do programa com os da nuvem e perceber porque é que um funcionário aparece num computador e não noutro.',
      'Gestão de Salários (88): página própria com a comparação de dois anos mês a mês (valor e percentagem), pessoas pagas por mês e por ano com a média, meses em falta assinalados, folhas que não conferem, gráfico da evolução e Excel do ano; resumos que não falham com meses vazios ou folhas incompletas.',
      'Transição dos computadores antigos (99): o script aceita temporariamente a assinatura v1 (EXIGIR_V2 = false) durante a passagem da 2.10 para a 2.14.3; Aparelhos Ligados mostra a versão e o tipo de assinatura (v1 ou v2) de cada aparelho; «Trocar o Segredo» avisa se ainda houver aparelhos com a 2.10; procedimento único ordenado no LEIA-ME.',
      'Chaves separadas para os dados reservados (54): as Remunerações e a Previdência Social passam a ser cifradas na nuvem com chaves próprias; o envelope Web de cada conta só recebe as chaves dos acessos que tem; cada consulta reservada fica na Auditoria.',
      'Contas na versão Web (69): criar contas, mudar perfis e acessos, desactivar, repor a palavra-passe, desbloquear e terminar sessões a partir da Web, com confirmação da palavra-passe nas acções sensíveis e tudo na Auditoria.',
      'Biblioteca na versão Web (100): todos os itens do catálogo abrem também na Web e no telemóvel, com teste automático que percorre o catálogo inteiro e dá a razão de qualquer item que não abra.',
      'Histórico das Remunerações (35): separador «Remunerações» na ficha do funcionário com o mês a mês, carga de vários meses de uma vez, migração única da folha guardada na ficha e correcção da ligação entre as folhas carregadas e a ficha.',
      'Pesquisa de funcionários (106): campo de pesquisa por nome, NUIT ou n.º em todos os sítios onde se escolhe um funcionário; registo de todos os documentos emitidos com filtros e reemissão.',
      'Digitalizador profissional (9–16): detecção das bordas, correcção da perspectiva com cantos ajustáveis à mão, margens e orientação automáticas, filtros (Automático, Melhorado, Cores Vivas, Cinzento, Preto e Branco adaptativo, Remover Sombras e Poupança de Tinta), ajustes de brilho, contraste, nitidez e ruído, várias páginas (reordenar, apagar, refazer), A4/Carta até 300 ppp e PDF; motor próprio em JavaScript sobre canvas, carregado só quando se abre (decisão registada: em vez de embutir 12 MB de OpenCV.js, o mesmo resultado sem engordar o programa).',
      'Emitir Documentos de Remuneração (36 e 38): página própria no menu Administração com vários funcionários de uma vez, período e modelo (recibo, extracto da folha do mês, declaração de abonos e descontos por período, rendimento, crédito, evolução, detalhes, contagem de tempo e TSU), com pré-visualização e Word; os recibos escolhem o ano e depois o mês; o resumo das folhas diz «N meses, de … a …», os meses em falta, o último mês e os totais por orgânico.',
      'Leitura das fichas de avaliação (102): antes de extrair, escolhe-se o MODELO da ficha (folha antiga até 2018–2019, docente da Resolução n.º 19/2019 com modo semestral ou só final, SIGEDAP do Decreto n.º 55/2009 e fichas do SAD 2026); o modelo proposto depende do ano avaliado e da carreira, não da data de hoje; todas as páginas aparecem em miniaturas escolhíveis; páginas danificadas mostram a razão em vez de esconder o ficheiro; com o modelo antigo escolhido, os campos da classificação de 2017 são encontrados; cada modelo documenta critérios, escala, periodicidade e fórmula da classificação final.',
      'Gestão Financeira (39, 40 e 71): página com o gasto por escola e sector e por grupo (docentes, técnicos, apoio, direcção), por ano e mês com acumulado, comparação com o ano anterior, descontos por tipo, pessoas pagas e média; sai em Excel e Word.',
      'Sincronização arrumada (104): Estado, Ligação, Actualizações e Ajuda separados, cada opção num só sítio, com um texto curto a explicar para que serve.',
      'Instalar a versão Web e telemóvel (103): botão «Instalar» com passos por plataforma, detecção de telemóvel com navegação em baixo e alvos de toque maiores.',
      'Ficheiros numa área só (105 e 113): arrastar, escolher, fotografar, digitalizar e colar imagem numa única área clara; no processo digital do funcionário há a fila do que entrou, com o progresso de cada ficheiro; «Colar» passou a «Colar Imagem», com uma explicação curta; os campos ficam na ordem Categoria, Nome do Ficheiro e Descrição.',
      'Reciclagem (107): eliminação definitiva só para o Administrador máximo, com confirmação e Auditoria; ver e editar antes de repor.',
      'Verificar Documento (110): histórico das verificações já feitas e indicação da última alteração do documento.',
      'Menu do utilizador (101): «Preferências» agrupa o tema, os sons (com «Experimentar», volume e escolha por tipo de aviso), as animações, o tamanho da letra e a página inicial; a saída adapta-se à plataforma («Terminar Sessão» na Web e no telemóvel).',
      'Utilizadores e perfis (108): texto das permissões em frase normal, numa lista arrumada, e tabela clara do que cada perfil pode fazer.',
      'Carreiras, Regras e Formação (109): regras com a citação do artigo de onde vêm (EGFAE, REGFAE, SIGEDAP e o diploma de 2002 sobre carreiras).',
      'Animações (50) e R.html (60): transições de página, cartões em sequência, esqueletos de carregamento e janelas suaves com «Reduzir animações»; verificação automática que falha se houver inserções de HTML sem escape.',
      'Segurança (R-01 do relatório de análise da 2.14.2): o PBKDF2 dos envelopes Web deixou de correr dentro do bloqueio (as operações demoradas saíram das secções críticas) e o teste concorrente passa a ter um limite determinístico; go test -race corre três vezes e os logs acompanham o pacote.',
      'SBOM e testes (R-03, R-04): o serialNumber do SBOM identifica correctamente a versão; o aviso de escape do teste Python desapareceu.'
    ]
  },
  {
    v: '2.14.2', d: '2026-12-03', novidades: [
      'Segurança – falha crítica da 2.14.1 corrigida (ponto 0): os envelopes de acesso à versão Web publicavam o hash da palavra-passe fora da cifra; quem obtivesse o JSON publicado conseguia abrir todos os envelopes sem saber palavras-passe. Agora o envelope publicado traz só o sal da palavra-passe e o número de iterações; o hash refaz-se a partir da palavra-passe escrita e nunca sai do computador. Os envelopes antigos são substituídos na primeira sincronização e removidos da nuvem. Depois de instalar esta versão, troque o segredo do script e a chave dos dados – o procedimento está no LEIA-ME.',
      'Segurança – testes de ataque na suíte de unidade: com SÓ o JSON publicado nenhum envelope abre (TestPonto0AtaqueEnvelopesPublicados); com a palavra-passe certa a versão Web abre o envelope de uma conta que nunca entrou no programa (TestPonto0WebAbreEnvelopeSemEntrada); os envelopes antigos com cred são substituídos na primeira sincronização e removidos da nuvem (TestPonto0SubstituicaoNaSincronizacao).',
      'Classificações manuscritas (79): «Extrair para a Ficha» numa ficha de avaliação anexada passa a usar a leitura por recortes – a grelha das notas e a zona dos comentários são recortadas e lidas pelo assistente, sem enviar nomes nem cabeçalhos; as notas de cada critério e os comentários chegam à ficha com confirmação campo a campo.',
      'Despachos (80): a leitura de nomeação definitiva e outros despachos passa a tirar o número de processo, a data, a carreira, o nível e o visto do Tribunal Administrativo, com regras por tipo de documento.',
      'Pré-visualização do Word (78): os documentos .docx abrem numa pré-visualização fiel (tabelas, listas, cabeçalhos, imagens e quebras de página) nos anexos, na Biblioteca e nos documentos emitidos; se algo não puder ser reproduzido, mostra o PDF fiel e há sempre «Abrir no Word».',
      'Ficheiro arrumado (81): as opções da janela de ficheiro dependem do tipo aceite – Digitalizar só para papel (imagem ou PDF), Colar só para imagens, cópias (.sgrhbak), chaves (.key), .zip e folhas só com Escolher e arrastar – tudo numa linha.',
      'Câmara nas mensagens (82): o menu Fotografar/Digitalizar volta a funcionar no computador e no telemóvel.',
      'Página não salta para cima (83): depois de gravar, filtrar ou fechar janelas, a página repõe a posição de deslocamento onde estava.',
      'Documentos no telemóvel (84): antes de dizer «não confere», o programa sincroniza e procura outra vez; se ainda não chegou, diz «ainda não sincronizado – tente dentro de alguns segundos» e mostra a verificação pública mínima.',
      'Cabeçalho completo (85): todos os documentos emitidos levam «República de Moçambique · Província de Tete · Governo do Distrito de Marávia · Serviço Distrital de Educação, Juventude e Tecnologia».',
      'Descontos e Evolução (86): escolher o ano ou o período em vez de mostrar tudo; tabelas divididas como no recibo.',
      'Formação e Capacitação (87): novos menus de planos de formação, necessidades por sector, participantes, certificados, relatórios e indicadores.',
      'Gestão de Salários (88): menu melhorado, comparação por anos, número de funcionários pagos por mês e por ano, evolução e resumos robustos.',
      'Recibo fiel ao modelo (73a): duas tabelas lado a lado (Abonos à esquerda, Descontos à direita) e por baixo o somatório com Total de Abonos, Total de Descontos e Salário Líquido; o orgânico, o código da ordem de pagamento e a data como no modelo.',
      'Comprovativo de Contagem de Tempo (73b) conferido campo a campo com o modelo; QR em mais quatro páginas (75); quem emite (76) e verificação pública mínima do QR (74) no script.',
      'Página «Emitir Documentos de Remuneração» (36): funcionários, período e modelo (recibo, extracto, declaração, rendimento, crédito, evolução, contagem de tempo e TSU) com pré-visualização, Word, PDF, QR e número.',
      'Emitir recibos (38): escolher o ano e o mês; orgânico com código e nome; resumo com meses guardados, meses em falta, último mês e totais por orgânico.',
      'Gestão Financeira (39, 40 e 71): gasto por escola e sector e por grupo, por ano e mês com acumulado, comparação com o ano anterior, descontos por tipo, pessoas pagas e média, meses em falta e folhas que não conferem; sai em Excel e Word.',
      'Chaves separadas para os dados reservados (54): cada conta e o seu envelope Web recebem só as chaves dos acessos que tem; a Auditoria regista cada consulta reservada.',
      'Contas na versão Web (69): o Administrador autorizado cria contas, muda perfis e acessos, desactiva, repõe a palavra-passe, desbloqueia e termina sessões, com confirmação da palavra-passe nas acções sensíveis.',
      'Caixa de escrever das mensagens (49): emoji e clipe à esquerda, câmara à direita, enviar fora, toda a largura, até 6 linhas, igual no computador e no telemóvel; imagens das mensagens (48) abrem em grande no programa, na Web e no telemóvel.',
      'Animações (50): transições de página, cartões em sequência, números a contar, esqueletos de carregamento e janelas suaves, com a opção «Reduzir animações».',
      'Troca de temas com varredura diagonal (98): o tema novo cobre o ecrã em cerca de meio segundo com uma faixa de luz suave na fronteira, a partir do botão clicado ou de um canto; funciona no computador, na Web e no telemóvel; com «Reduzir animações» ou movimento reduzido a troca é instantânea; onde a API não existe, esvaimento de 200 ms; no arranque não há animação.',
      'Digitalizador profissional (9–16): OpenCV.js embutido (carregado só quando se abre) com detecção de bordas, perspectiva, margens e orientação, cantos ajustáveis, filtros (Automático, Melhorado, Cores Vivas, Cinzento, Preto e Branco adaptativo, Remover Sombras e Poupança de Tinta), ajustes de brilho, contraste, nitidez e ruído, várias páginas, papel e resolução até 300 ppp e PDF pesquisável.',
      'Drive arrumado (41) por módulo com as duas pastas de cópias juntas e recuperador de emergência para o Administrador máximo; construtor seguro de HTML R.html aplicado em toda a interface (60); servidor em pacotes internos (58, 59); Diagnóstico da Nuvem (21) para ensaiar o script numa pasta de Drive de ensaio e guardar a evidência.'
    ]
  },
  {
    v: '2.14.1', d: '2026-12-02', novidades: [
      'Segurança: a biblioteca de folhas de cálculo (SheetJS) passa à versão 0.20.3, que corrige duas vulnerabilidades públicas conhecidas (CVE-2023-30533 e CVE-2024-22363); o SBOM foi actualizado com o novo SHA-256.',
      'Segurança: a protecção das palavras-passe sobe de 210 000 para 600 000 iterações (referência da OWASP para PBKDF2-SHA256); as palavras-passe antigas continuam a entrar normalmente e são protegidas com o novo número na primeira entrada.',
      'Segurança: a política de segurança do programa (CSP) passa a permitir só «wasm-unsafe-eval», em vez de «unsafe-eval», apertando o que o JavaScript embutido pode executar (o reconhecimento de texto continua a funcionar).',
      'Privacidade: os dados de demonstração (exemplos/seed-demo.json) passam a usar um registo claramente fictício.',
      'Sincronização mais resistente: falhas passageiras (rede, nuvem ocupada, outro computador sincronizou ao mesmo tempo) repetem-se sozinhas, até 5 vezes com espera crescente, sem mostrar erros; se persistir, aparece uma mensagem simples e o detalhe técnico fica na página Sincronização.',
      'Sincronização mais rápida na Web: cada alteração segue em cerca de 1 segundo (juntando gravações seguidas) e, com a página aberta, os outros aparelhos recebem as novidades a cada 10 segundos.',
      'A Biblioteca volta a funcionar na versão Web (corrigido «catalogoBibWeb is not defined»).',
      'A entrada bloqueada por tentativas falhadas diz a causa real e o tempo que falta, fica na Auditoria e o Administrador pode desbloquear em Utilizadores.',
      'Primeiro acesso com dados importantes: a movimentação para «dados-anteriores-…» nunca colide (era a causa do erro 502) e uma movimentação interrompida é reconhecida no arranque, sem perder nada.',
      'Cada consulta ao resumo das folhas de salários fica na Auditoria.',
      'Acesso Web de todas as contas activas: uma conta nova ou que nunca entrou no programa já pode entrar na versão Web (a chave chega em cada sincronização).',
      'Campo de ficheiro único em português, com Escolher, Câmara/Digitalizar, Colar, miniatura e ✕; «Editar Anexo» na linha e «Nome do documento (Guardar como)» ao anexar.',
      '«Extrair para a Ficha» usa o texto já reconhecido ou reconhece no aparelho, e mostra o texto lido com os campos iguais e os que faltam.',
      'Imagens das mensagens verificadas no programa e na Web, com entrega pela nuvem quando o ficheiro local não chegou.',
      'Todas as horas passam à hora do aparelho (19 sítios guardavam UTC).',
      'Mapas: «Carregar camada» em Configuração › Mapas; Sincronização com separadores Estado, Ligação, Actualizações e Ajuda e só duas opções.',
      'Rotação do segredo: a lista de aparelhos mostra quais já usam o segredo novo e quando foi mudado.',
      '«Verificar Documento» lê o código QR no computador (câmara, ficheiro imagem/PDF ou manual) com o leitor gratuito jsQR embutido.',
      'Plano de carreiras também em Word, com impacto orçamental por ano.',
      'Segurança: chaves locais protegidas em todas as plataformas; teste de intrusão do modo de rede; construtor de HTML seguro; CI com govulncheck e gosec.'
    ], correccoes: [
      'Datas das versões nas Novidades: a 2.14.0 aparecia com data no futuro.'
    ]
  },
  {
    v: '2.14.0', d: '2026-12-01', novidades: [
      'Sincronização quase em tempo real: cada alteração é enviada logo (em 3 segundos) e os outros aparelhos sabem que há novidades em cerca de 15 segundos, com uma consulta leve que respeita as quotas gratuitas do Google; sem Internet continua tudo a funcionar e guarda-se no aparelho.',
      'Quota da nuvem à vista em Sincronização (pedidos, propriedades, chamadas externas) e ritmo automático: abranda quando o aparelho está parado ou a quota passa dos 70%.',
      'Digitalizar: junto de cada campo de ficheiro, «Digitalizar» com a câmara do telemóvel (várias páginas, rodar, endireitar, cortar e realçar) e um PDF no fim; também se pode arrastar o ficheiro para o campo.',
      'Texto reconhecido (OCR) das digitalizações, no próprio aparelho e sem Internet: o tipo de documento é reconhecido e o texto fica junto do anexo («Texto»).',
      'Avaliação do Desempenho: «Ler a ficha» anexada – o modelo, o ano e o período reconhecem-se no aparelho; as notas manuscritas e os comentários são lidos pelo assistente só a partir dos recortes marcados (sem nome, NUIT nem cabeçalho) e tudo é confirmado antes de gravar; a ficha abre no visualizador interno e a avaliação guarda a ficha de origem.',
      'Fichas só anuais para os modelos semestrais; leitura também da folha trimestral (200 pontos, 3 períodos).',
      'Remunerações: as folhas de salários ficam guardadas por mês e orgânico; daí EMITEM-SE o Recibo de Pagamento de Salário, a Declaração de Rendimento Mensal, a declaração para crédito e a evolução salarial; o Comprovativo de Contagem de Tempo e a Comunicação de Enquadramento Provisório na TSU também em Documentos e Modelos.',
      'Código QR em todos os documentos emitidos e nova página «Verificar Documento» (número e código, leitura do QR no telemóvel e conferência do valor líquido).',
      'Folhas de Salários: totais por ano e mês e por orgânico (sem nomes) e Excel do ano.',
      'Mudança e Conversão de Carreira separadas (Docente N4 → N3 → N2 → N1 é mudança; Docente → Instrutor e Técnico Pedagógico é conversão) e Plano do gestor com o ano de cada acto e o impacto orçamental.',
      'Linha da carreira por baixo do nome de quem assina (Configuração › Instituição e Assinaturas).',
      'Mensagens ao estilo do WhatsApp: caixa de escrever arredondada, câmara, miniaturas, fundo das conversas (cor, padrão ou imagem própria, em todos os aparelhos); apagar para todos e depois «Remover o rasto».',
      'Pré-visualização do Excel antes de guardar; botão «Voltar» sempre visível ao descer nas páginas.',
      'Segurança: troca do segredo do script sem parar ninguém, chave dos dados protegida pelo Windows, cópia de quarentena antes de desligar um computador, cópias de segurança verificadas, restauro que volta atrás se falhar e actualização que volta à versão anterior se a nova não arrancar.',
      'Data e hora em cada pedido ao assistente e em cada anexo.'
    ], correccoes: [
      'O tema escolhido na versão Web passa a aplicar-se também no programa (e vice-versa).',
      'Mensagens: imagens visíveis no telemóvel; acções (editar, apagar) também sem rato.',
      'Biblioteca na versão Web: documentos substituídos ou acrescentados no programa já abrem.',
      'Reciclagem comum ao programa e à versão Web.',
      'Janela da Classificação: todos os campos visíveis.',
      'Folhas de vários meses de uma vez: a mesma pessoa já não aparece como «sem correspondência»; um mês antigo já não substitui a folha mais recente da ficha.',
      'Ficheiros sem registo (órfãos) ou fora do catálogo deixam de se servir.',
      'Contas novas entram logo na versão Web (o script deixa de guardar a lista antiga durante um minuto).',
      'Duas pessoas a gravar a mesma ficha ao mesmo tempo no mesmo computador (ou pela rede local): ficam as alterações das duas, campo a campo.'
    ]
  },
  {
    v: '2.13.0', d: '2026-12-04', novidades: [
      'Remunerações (acesso reservado): carregar os recibos de salário do Portal FAE (PDF ou .zip), com abonos, descontos, líquido, NIB e orgânico por mês; o recibo passa a ser a folha de salário de cada funcionário; Declaração de Rendimento, Declaração para Crédito Bancário (com a margem de um terço), Detalhes de Abonos e Descontos e Evolução Salarial em Word; conferência do vencimento com a TSU.',
      'Folhas de Salários: indicadores de gastos com pessoal (massa salarial, vencimentos base, descontos legais e bancários, líquido, médias, sobreendividamento) por sector, carreira, sexo, vínculo e por tipo de abono ou desconto.',
      'Originais em alta qualidade: as digitalizações comprimidas guardam o original também na nuvem, à parte e cifrado; «Original» abre-o em qualquer computador ou na versão Web (com o SHA-256 conferido). BI, NUIT, habilitações, despachos, vistos e recibos são comprimidos com menos perda (300 ppp).',
      'Versão Web: anexar documentos ao processo digital (também do telemóvel) e abrir os originais; pré-visualizar qualquer ficheiro antes de o enviar.',
      'Extrair para a Ficha: lê no próprio computador o Comprovativo de Contagem de Tempo, o recibo, o BI ou a nomeação (PDF ou Word com texto) e propõe os dados para a ficha, campo a campo; também pelo assistente («preenche a ficha com este documento»), sem enviar dados pessoais.',
      'Relatórios Periódicos com Índice, Índice de Tabelas, Índice de Figuras e Lista de Siglas e Acrónimos, gerados automaticamente.',
      'Formação e Capacitação: quem nunca teve formação desde o ingresso, licenciados só com formações curtas e cobertura por sector.',
      'Formação em Gestão de RH: quatro módulos novos – Carreiras Antigas, Quadro de Pessoal, Mudança de Carreira por Habilitação e Impacto Orçamental.',
      'Progressão e Promoção: separador Mudança de Carreira (N4 → N3 → N2 → N1 e Instrutor e Técnico Pedagógico, com previsão pelo curso em andamento) e impacto orçamental também das mudanças de carreira.',
      'Painel e Escolas e Sectores: os cartões filtram a lista (mulheres, docentes, quadro definitivo, mudança de carreira, escolas sem director…).',
      'Perfil Técnico Sénior (gere tudo menos contas e ligação); Reciclagem de 30 dias e versões anteriores de relatórios e documentos; eliminar relatórios e documentos (quem os criou ou um gestor, com auditoria).',
      'Livro de Documentos com data e hora, última alteração, «Corrigir» um documento emitido e histórico de versões.',
      'Feriados com nome e significado, tolerâncias de ponto de um só ano, e feriados na Agenda; intervalo da sincronização à escolha (5 a 60 minutos); Configuração organizada por separadores.',
      'Sons de notificação à escolha; pull-to-refresh no telemóvel; entrada e formulários empilhados no telemóvel.',
      'Assistente: tabelas das respostas mostradas como tabelas; aceita PDF com texto.'
    ], correccoes: [
      'Tema: deixa de voltar a «Automático» – a fusão da sincronização passa a ser campo a campo (no programa e na versão Web).',
      'Versão Web: «não ligado à nuvem» nos Pedidos de Acesso – agora aprova e recusa como no programa; mensagens e anexos de mensagens visíveis também na Web.',
      'Imagens nas mensagens pré-visualizadas logo ao abrir a conversa, também no telemóvel.',
      'Contraste do tema escuro (balões de mensagens, cartões, etiquetas).',
      'Word e Excel no visualizador: alinhamentos, avanços, cores, listas numeradas, células unidas e imagens; o conteúdo dos ficheiros passa por um filtro de segurança e o visualizador só abre endereços do próprio programa.',
      'Imagens: dimensões e proporções verificadas antes de descodificar (protecção contra imagens «bomba»); sem cópia do original não se comprime; guarda-se o nome enviado e o tipo (MIME) original e o derivado.',
      'Auditoria: o endereço IP é o da própria sessão; depois de 90 dias mostra-se só a rede (ex.: 192.168.1.x) e só o Administrador máximo vê o endereço completo.',
      'Actualização: a versão anterior fica guardada como «.anterior» para voltar atrás; o ajudante de troca já não usa «-ExecutionPolicy Bypass»; o progresso indica «cerca de» MB.',
      'Tarefas em segundo plano (envios, caixa de correio, envelopes) terminam antes de fechar o programa; testes sem corridas (go test -race).',
      'Impacto da promoção calculado a partir do escalão actual.'
    ]
  },
  {
    v: '2.12.0', d: '2026-12-03', novidades: [
      'Visualizador próprio do programa: os PDF desenham-se dentro do programa (também no telemóvel, onde antes não abriam), imagens com zoom, Word, Excel e texto, com «Guardar uma Cópia», «Imprimir» e «Fechar» sempre à vista. Os anexos (por exemplo as fichas de classificação) abrem aqui primeiro, em vez de irem logo para o leitor de PDF do Windows.',
      'Menu do utilizador novo (clique na fotografia ou no nome): tema, preferências, palavra-passe, leitura e acessibilidade, novidades, visita guiada, Guião, bloquear e sair – também no telemóvel.',
      'O tema segue o utilizador em todos os aparelhos; pode escolher «Usar este tema só neste aparelho».',
      'Versão Web: mensagens privadas entre utilizadores (com as mesmas chaves do programa) e as conversas do assistente iguais em todos os aparelhos.',
      'Telemóvel: a barra superior nunca sai de vista, o emblema leva ao Painel, o botão do menu é animado (traços → seta ou cruz), as janelas e o assistente cabem no ecrã com o «Fechar» sempre visível. «Instalar no Telemóvel ou Computador» no menu do utilizador.',
      'Auditoria: «Utilizadores Ligados Agora» (aparelho, endereço IP e última actividade) e coluna «Endereço IP»; o Administrador vê a actividade de todos os computadores e navegadores, também na versão Web.',
      'Fotografias e digitalizações grandes (JPG e PNG) comprimidas antes de irem para a nuvem; o original fica guardado no computador onde foi carregado (pasta «originais»).',
      'Configurações dos Documentos organizadas por grupos (Página e margens, Texto, Tabelas); margens de 2,5 cm em todos os lados, a mudar de 0,5 em 0,5 cm; corpo justificado e sem recuo na primeira linha em todos os documentos.',
      'Publicação de versões: explicação no ecrã do que muda quando a actualização é obrigatória.'
    ], correccoes: [
      'Actualização automática: a contagem dos MB e da velocidade passa a ser real desde o início (antes ficava em «0,0 MB» e saltava de 15% para 94%).',
      'Actualização: o erro «Access is denied» ao substituir o programa já não impede a instalação – o programa tenta de novo e, se o Windows continuar a recusar, instala a versão nova ao fechar e volta a abrir sozinho.',
      'Tabela Salarial Única indicada como Decreto n.º 1/2023, de 17 de Janeiro (BR n.º 11, I Série); valores conferidos com o Boletim da Biblioteca (iguais ao Anexo I da TSU na redacção do Decreto n.º 2/2023, do mesmo Boletim).',
      'Perfil de Desempenho e Competências já não aparece repetido nas Avaliações.',
      'Cabeçalho do assistente legível em todos os temas.',
      'Clicar no emblema já não dá «página não encontrada» na versão Web.'
    ]
  },
  {
    v: '2.11.0', d: '2026-12-02', novidades: [
      'Ecrã adaptável a computador, tablet e telemóvel: a barra superior vai de ponta a ponta (com o emblema e «SGRH·Marávia») e um só clique (ou Ctrl+B) esconde ou mostra o menu; no telemóvel o menu abre como gaveta.',
      'Sincronização › «Aparelhos Ligados»: lista dos computadores e navegadores (também telemóveis) que sincronizam, com a versão, a última sincronização e o utilizador.',
      'Versão Web: fotografias de perfil (utilizadores e funcionários), anexos do processo e documentos da Biblioteca abrem e pré-visualizam; vêm da nuvem, cifrados, e ficam guardados no navegador.',
      'Tabela Salarial Única do Decreto n.º 1/2023 (BR n.º 11, I Série, de 17 de Janeiro) já incluída: não desaparece em sessões novas nem noutros aparelhos e não é preciso importá-la. Escalões pela ordem legal C → B → A (a promoção entra no escalão C).',
      'Formação em Gestão de RH com figuras próprias em cada módulo (ciclo de RH, linha do tempo dos diplomas, hierarquia das normas, TSU, contagem do tempo, progressão e promoção, avaliação, processo individual, necessidades de professores), legendas numeradas e novo aspecto; as figuras vão também para o Manual em Word.',
      'Guião do Utilizador em Word e PDF: imagens de margem a margem, com setas a indicar onde clicar, legendas numeradas à esquerda e texto a 1,5.',
      'Todos os documentos: cabeçalho institucional (República…) a 1,15 e corpo a 1,5.',
      'Transições suaves entre páginas e no menu, iguais no programa do computador e na versão Web (desligam-se em Preferências › «Menos animações»).'
    ], correccoes: [
      'O emblema da República faltava em relatórios gerados (sobretudo na versão Web, num endereço com subpasta): as imagens passam a ir embutidas em todas as saídas (Word, PDF, impressão e pré-visualização).',
      'A configuração (por exemplo a Tabela Salarial) é fundida chave a chave entre computadores: um computador novo já não apaga o que os outros têm.',
      '«Director do Serviço Distrital» no singular em todos os documentos.',
      'Segurança (revisão técnica): pedidos à nuvem com assinatura canónica e número único (repetições recusadas); o servidor local só aceita alterações vindas das suas próprias páginas e do próprio computador; gravação de ficheiros com nome temporário único; a chave da versão Web já não fica em claro no separador do navegador.',
      'Endereço real do site nas instruções: https://albertoadelia.github.io/sgrh-maravia/ (pasta docs).'
    ]
  },
  {
    v: '2.10.2', d: '2026-12-01', novidades: [], correccoes: [
      '«Preparar a Pasta do Site (.zip)» na janela do programa dava «Não foi possível obter o ficheiro: ligação inválida»; agora grava o .zip normalmente.',
      'Aviso na Versão Web: fase de ensaio – usar só com contas de Administrador ou dados de teste até à revisão de segurança.'
    ]
  },
  {
    v: '2.10.1', d: '2026-11-30', novidades: [], correccoes: [
      'Versão Web num endereço com subpasta (por exemplo https://albertoadelia.github.io/sgrh-maravia/): o emblema aparece nos documentos, no Excel e no Word gerados.'
    ]
  },
  {
    v: '2.10.0', d: '2026-11-30', novidades: [
      'Versão Web (primeira etapa): o SGRH pode abrir-se num endereço da Internet (https://albertoadelia.github.io/sgrh-maravia/), alojado gratuitamente no GitHub Pages. Entra-se só com o utilizador e a palavra-passe; os dados continuam cifrados e só são decifrados no navegador.',
      'Sincronização › Versão Web (só o Administrador máximo): «Preparar a Pasta do Site (.zip)» e «Como Publicar». A pasta não leva dados.',
      'Na versão Web: fichas e todas as colecções, relatórios, documentos gerados, sincronização com os computadores, auditoria, bloqueio, preferências e assistente; instalável como aplicação no computador e no telemóvel.',
      'Novo ícone do assistente (balão com brilho), com gradiente e aro luminoso.',
      'Termos de Portugal: «transferir» e «transferência» em vez de «descarregar» e «descarga».',
      'Chave de publicação: quando se escolhe por engano a Chave de Recuperação, o programa diz qual é o ficheiro certo.'
    ], correccoes: [
      'Código do serviço da nuvem (script) actualizado para a versão Web: depois de o colar, crie uma nova versão da implementação.'
    ]
  },
  {
    v: '2.9.0', d: '2026-11-30', novidades: [
      'Computador novo só com o utilizador e a palavra-passe: o próprio ficheiro do programa de cada computador ligado passa a levar a ligação. Basta copiá-lo para outro computador; o código de ligação fica escondido em «Tenho um código de ligação», só para cópias que nunca estiveram ligadas.',
      'Primeira transferência em segundo plano: o programa abre logo que chegam os dados essenciais (contas, funcionários, configuração); os documentos continuam a chegar enquanto se trabalha.',
      'Antes e durante a transferência: quantos megabytes vai receber (dados e documentos), a velocidade e o tempo que falta.',
      'Poupar megabytes: receber agora só os dados e os documentos (fotos e digitalizações) mais tarde – ao entrar e em Sincronização › Documentos.',
      'Contagem do tempo de serviço em anos, meses e dias (por esta ordem), pelo calendário; a Certidão de Contagem de Tempo tem colunas Anos, Meses e Dias por período.',
      'Formação em Gestão de Recursos Humanos: 12 módulos (o que faz a Repartição, linha histórica de 1987 a 2026, quadro legal, carreiras e TSU, provimento e contagem do tempo, progressão e promoção, avaliação e fichas de classificação, assiduidade e prova de vida, aposentação e previdência, digitalização – SIP, e-CAF, e-Folha –, processo individual e ética, planificação) com 96 perguntas, manual em Word e certificado.',
      'Guião do Utilizador com Leitura e Auto-avaliação no mesmo lugar: 10 lições e 80 perguntas; imagens novas.',
      'Assistente: «Redigir um Documento» (ofício, informação-proposta, despacho, acta, convocatória, circular, termo de referência…), «Relatório com os Números» (estatísticas sem nomes do período) e «Rever o Texto»; cada resposta pode ser guardada em Word com o cabeçalho oficial.',
      'Emojis: todas as bandeiras dos países (268), com nomes em português.'
    ], correccoes: [
      '«Chave de Emergência» com maiúsculas; «A preparar este computador» e a contagem dos documentos (por exemplo, «documentos: 12 de 95») aparecem correctamente.',
      'Títulos: «1. O Que Faz…» (maiúscula depois do número) e «num», «numa», «pelo», «pela» em minúsculas.'
    ]
  },
  {
    v: '2.8.1', d: '2026-11-29', novidades: [
      'Código de ligação novo (começa por «SGRH2-»), só com letras maiúsculas e algarismos em grupos de 5: já não se estraga ao passar pelo WhatsApp, e-mail ou Word.',
      'O código pode ser guardado como ficheiro .txt (botão «Guardar como Ficheiro») e aberto ou arrastado no ecrã de entrada do computador novo.'
    ], correccoes: [
      '«O código de ligação não é válido» ao colar um código enviado por mensagem: o programa ignora espaços, quebras de linha, aspas, travessões e caracteres invisíveis, e diz qual é o problema.',
      'O código gerado num computador ligado só pelo endereço do script vinha incompleto.',
      'O botão «Copiar» do código funciona também na janela do programa.'
    ]
  },
  {
    v: '2.8.0', d: '2026-11-29', novidades: [
      'Entrada num computador novo só com a conta: o programa vai buscar os dados à nuvem sozinho, com barra de progresso (percentagem, MB recebidos, velocidade e tempo estimado), sem pedir ficheiros nem depender de um Administrador.',
      'Código de ligação (Sincronização › Usar o SGRH noutro computador) para cópias do programa que não trazem a ligação, e botão «Guardar uma Cópia do Programa» que grava o programa já ligado à nuvem.',
      'Actualizações com barra de progresso (transferir, verificar e instalar).',
      'Painel de emojis ao estilo do WhatsApp: categorias, pesquisa em português, emojis recentes e tom de pele.',
      'Assistente com botão redondo só com ícone, janela mais compacta e histórico de conversas que acompanha o utilizador em qualquer computador.',
      'Prova de Vida: «Seleccionar Todos os Pendentes» (todas as páginas), «Inverter» e «Limpar», com contador; caixa «seleccionar todos» no cabeçalho das listas.',
      'Formação: Guião do Utilizador com imagens, 8 lições com 40 perguntas de auto-avaliação (ordem das respostas baralhada), «Repetir as Erradas» e certificado; visita guiada completa (Ir para, bloqueio, temas, mensagens, aniversários, prova de vida, alertas, sincronização, assistente).',
      'Listas Suspensas actualizadas: Director do Serviço Distrital, classes da 1ª à 12ª, 12ª + 1 a 12ª + 3, Licenciatura, Mestrado e Doutoramento; habilitações literárias revistas.',
      'Pirâmide etária e gráficos com os números escritos nas barras.',
      'Mapa: imagens do mapa e do satélite passam pelo próprio programa (sem bloqueios) e ficam guardadas para uso sem Internet; «Atribuir Postos pelo Nome» com relatório claro do que mudou.'
    ], correccoes: [
      'Já não aparece «Configuração Inicial» nem o pedido de ficheiro num computador onde a conta já existe.',
      'Contas existentes não são obrigadas a mudar a palavra-passe ao entrar noutro computador (só quando foi o Administrador a defini-la).',
      'Erro «resposta inesperada (código 200)»: repetição automática com espera e menos pedidos à nuvem quando ela está ocupada.',
      'Perguntas das lições escritas como frases normais (só a primeira letra maiúscula).'
    ]
  },
  {
    v: '2.7.0', d: '2026-11-29', novidades: [
      'Mensagens quase imediatas (caixa de correio na nuvem verificada de 10 em 10 segundos), com aviso sonoro só para mensagens novas, emojis, anexos de qualquer formato (até 25 MB, incluindo .zip) guardados durante um prazo, editar nos primeiros 15 minutos, apagar as próprias mensagens e confirmação de leitura.',
      'Temas ao estilo do Windows – Claro, Escuro e Automático (segue o Windows) – com cor de destaque à escolha, e novas Preferências do Utilizador: tamanho da letra, densidade das listas, menos animações, página ao entrar e som das mensagens. As preferências seguem a pessoa para qualquer computador.',
      'Centro de Notificações (sino): mensagens novas, pedidos de acesso, alterações recebidas e alertas de RH, em cartões alinhados.',
      'Visita guiada que aponta para cada parte do ecrã; aparece uma única vez por pessoa (em qualquer computador), depois da palavra-passe.',
      'Guião do Utilizador (em Word e PDF) e Formação com auto-avaliação e certificado interno de conclusão.',
      'Ver ficheiros dentro do programa, sem transferir: anexos da ficha, Biblioteca e mensagens (imagem, PDF, Word, Excel, texto e .zip). Arrastar e largar para anexar.',
      'Biblioteca: nomes completos dos diplomas em vez dos códigos POEMA, resumo por baixo de cada documento, documentos do SIGEDAP descritos, apagar documentos (só o Administrador) e limpeza dos ficheiros temporários do Word e do LibreOffice.',
      'Ficha Individual: fotografia à esquerda, finalidades novas em Title Case (Prova de Vida, Instrução de Processo Administrativo…), percurso e colocações, despachos com entidade, visto e publicação, radar das competências, aspas “ ” e rodapé do Word alinhado.',
      'Assistente: saudação certa para a hora, ajuda a redigir o documento aberto no editor (e insere o texto), lê documentos anexados (Word, Excel, texto), permite editar a pergunta anterior e adapta o tamanho ao ecrã.',
      'Mudar para Outra Conta (ex.: a conta institucional) em Sincronização: o programa testa a conta nova, copia tudo e os outros computadores passam sozinhos, sem reinstalar.',
      'Sucessão nos Cargos de Chefia, Análise de Pessoas (pirâmide etária, rotatividade, absentismo, mulheres nas chefias) e Necessidades de Professores por escola.',
      'Evolução: cada ano da tabela mostra as pessoas contadas e permite lançar os números oficiais por sexo e por grupo.',
      'Listas de Sugestões dos campos (função, disciplina, área, habilitações) a partir da folha «Listas Suspensas» do modelo POEMA, com importação do Excel.',
      'Validar Cópia (teste de restauro sem mexer nos dados), aviso de pasta de dados aberta noutro computador, folha «Índice» nos Excel com 3 ou mais folhas e folhas de salários lidas de um .zip com vários anos.',
      'Publicar uma versão: arrastar os ficheiros, número da versão e novidades lidos do próprio programa e barra de progresso.',
      'Pedido de acesso com telefone e motivo obrigatórios; o ecrã de entrada avisa sozinho quando o pedido é aprovado.'],
    correccoes: [
      'Auditoria: já não aparece «Cannot read properties of null» e mostra todos os utilizadores e computadores; mudar de página enquanto carrega já não dá erro.',
      'PDF sem a borda verde nas margens.',
      'A nova palavra-passe só é pedida no primeiro acesso ou quando o Administrador a repõe (já não a cada versão).',
      'A visita guiada e a palavra-passe já não se sobrepõem.',
      '«N por enviar» explica o que falta enviar e permite «Enviar Agora»; ficheiros sem alterações reais já não contam.',
      'Mensagem «Sem ligação ao servidor» só aparece se o programa não responder mesmo (com novas tentativas automáticas).',
      'Mapa: só as 14 localidades de Marávia (já não aparece Minga).',
      'Excel: «Situação a … · Fonte» no fim da tabela, à esquerda, e impressão ajustada à página.',
      'Formação: as participações registadas uma a uma juntam-se na mesma acção.',
      'Botões e nomes dos modelos em Title Case em todo o programa.'] },
  {
    v: '2.6.0', d: '2026-11-29', novidades: [
      'A conta é a chave: em qualquer computador com o programa, quem entra com a sua conta da instituição recebe a chave e os dados pela própria conta, mesmo que o computador tenha outra chave (por exemplo, uma instalação de teste). Os dados que lá estavam ficam guardados na pasta «dados-anteriores». Já não é preciso o Administrador nem a chave de recuperação.',
      'Conta criada noutro computador: se ainda não chegou, o programa vai buscá-la à nuvem no momento da entrada.',
      'Pedir acesso sem código: a pessoa preenche o pedido e aguarda o correio (até 30 minutos); o Administrador é avisado e decide. Pedidos de Acesso passa a estar no menu Administração. Novo campo «Contacto da Repartição» (telefone ou WhatsApp) mostrado a quem pede acesso.',
      'Computador emprestado: ao trocar de utilizador, o programa propõe enviar o que falta e apagar os dados do computador.',
      'Assistente flutuante no canto inferior direito, em todas as páginas, separado das Mensagens: respostas formatadas, ligações directas às páginas, botão de copiar, sugestões, captura de ecrã anexada (ou colada com Ctrl+V) e histórico das conversas de cada utilizador. Cumprimenta só na primeira conversa do dia e responde de forma curta e directa.',
      'O serviço do assistente passa sozinho para outro modelo quando o escolhido estiver ocupado ou deixar de existir.',
      'Datas: calendário próprio do programa, sempre em dd/mm/aaaa (dia, mês e ano), com escolha rápida do mês e do ano; também se pode escrever a data (as barras aparecem sozinhas).',
      'Editor dos documentos: régua vertical, e na própria barra a entrelinha, o espaço depois do parágrafo, as margens (Normal, Estreita, Moderada, Larga, Ofício) e a orientação Vertical/Horizontal; mais tipos de letra.',
      'Word sem os símbolos «↵»: cada linha passa a ser um parágrafo normal.',
      'Pré-visualização com «Orientação: Vertical / Horizontal» (em vez de «folha deitada»).',
      'Ordinais sem ponto: 1ª, 2ª … 12ª e 1º, 2º.',
      'Menus reorganizados (Auditoria e Pedidos de Acesso em Administração; relatórios juntos) e novo tema «Moderno» (padrão), com menu claro só com títulos e ícones discretos; novo tema «Leitura».',
      'Visita guiada na primeira entrada de cada utilizador (pode ser revista no menu do utilizador ou em F1).',
      'Nova mensagem: escolha dos destinatários em cartões com iniciais, cargo e quem está ligado, pesquisa e selecção visual.',
      'Auditoria: computador de cada registo, registos de todos os computadores (Administradores), entradas falhadas, actividade por dia e aviso de actividade invulgar.',
      'Movimentos: a mudança de escola guarda o local anterior no percurso da ficha, as nomeações preenchem as datas de provimento e no fim pode emitir logo o documento do acto.',
      'Relatório da Repartição passa a «Relatório Periódico» (mensal, trimestral, semestral, anual).'
    ], correccoes: [
      'Excel: o número gigante que aparecia por cima da tabela ao imprimir (a data do rodapé) foi corrigido.',
      'Mensagem de erro da chave dos dados reescrita em linguagem simples, com o que fazer.'
    ]
  },
  {
    v: '2.5.0', d: '2026-11-29', novidades: [
      'Navegação: em todas as páginas aparece o caminho (Grupo › Página › Ficha) e o botão «Voltar» (também Alt+←).',
      'Ícones de notificação no topo: aniversariantes (hoje e próximos dias), prova de vida do mês por fazer, mensagens e alertas com a cor do mais grave; a janela dos alertas agrupa por gravidade e por tipo.',
      'Data do ecrã bloqueado escrita correctamente («Domingo, 29 de Novembro às 08:39»); o olho de mostrar a palavra-passe já não aparece em duplicado.',
      'Datas sempre no formato dd/mm/aaaa na janela própria do programa.',
      'Configurações dos Documentos (Configuração): tipo e tamanho de letra, espaço entre linhas e parágrafos, alinhamento, margens, letra das tabelas e cor dos cabeçalhos. Por definição o texto é justificado e nenhuma linha avança para dentro.',
      'Pré-visualização antes de guardar ou imprimir, numa folha A4 (com Word, PDF e Imprimir). O PDF sai limpo, sem as cores nem as molduras do programa.',
      'Editor dos documentos e relatórios com menus (Ficheiro, Editar, Inserir, Formatar, Tabela), régua com as margens, tipo e tamanho de letra, cor, tabelas, imagens, quebras de página, localizar e substituir e contagem de palavras.',
      'Cabeçalho dos Excel: o emblema fica isolado no topo e centrado sobre a tabela; República, Província, Governo do Distrito, Serviço Distrital e Repartição em linhas separadas, só por cima das colunas da tabela.',
      'Ficha individual: escolha da finalidade (uso interno, arquivo, verificação…), cores neutras por definição, fotografia alinhada à direita e assinatura com a data ao centro e o cargo por baixo.',
      'Escolas e Sectores: director, director adjunto pedagógico, contacto e nomeação de cada escola (também detectados pela função), novas designações (EP 1ª–6ª, EB 1ª–9ª, ES 7ª–12ª) e nomes anteriores guardados quando a escola muda de nome ou de tipo.',
      'Alunos e turmas por classe em cada escola e importação a partir do Excel (totais ou detalhe por classe).',
      'Localidades do mapa só de Marávia (as dos distritos vizinhos são retiradas).',
      'Estrutura etária: idade média por carreira e sexo, carreira, tipo de escola e posto por faixa etária, idade de ingresso, jovens e pessoal perto do limite de idade.',
      'Percurso de provimento: contrato (com ou sem visto do Tribunal Administrativo), nomeação provisória e definitiva; contagem do tempo de serviço total e efectivo e nova Certidão de Contagem de Tempo de Serviço.',
      'Fichas de classificação por ano: folha antiga de 200 pontos (12 indicadores, 3 períodos), Ficha Anual da Resolução n.º 19/2019 e fichas do SAD 2026; o modelo de cada ano escolhe-se em «Modelos por ano». Os gráficos de desempenho juntam todos os modelos.',
      'Base completa: exportar todos os dados para Excel num só .zip, completar (os zeros já não substituem valores) e voltar a importar; aviso de crachás repetidos (o crachá em branco é aceite).',
      'Biblioteca: actualizar um documento (novo ficheiro, o anterior fica guardado), anexar o ficheiro às leis que só tinham a referência e corrigir título, estado e nota.',
      'Auditoria no menu Geral, com filtros por datas, acção, colecção e utilizador, resumo por utilizador e exportação para Excel; regista também os documentos emitidos e as exportações.',
      'Sincronização automática quando é precisa: 2 minutos depois das alterações, logo que a Internet volta e de 15 em 15 minutos.',
      'Pedir acesso no ecrã de entrada (com o código da instituição): o Administrador aprova, escolhe o perfil e a pessoa recebe a resposta por correio e entra com a palavra-passe que escolheu.',
      'Chave de emergência do Administrador máximo (.sgrhligacao ou código de texto, com palavra-passe própria) para ligar qualquer computador numa crise.',
      'Computador emprestado: «Desligar este computador» envia o que falta e apaga do computador os dados, as chaves e a ligação; «Trocar de utilizador».',
      'As versões novas instaladas pela actualização levam a ligação embutida: o mesmo programa pode ser copiado para outro computador.',
      'Utilizadores em Excel (sem palavras-passe): as contas novas recebem uma palavra-passe provisória, mudada na primeira entrada.',
      'Mensagens privadas entre utilizadores, cifradas de ponta a ponta, orientações do Chefe a todos e lista de quem está ligado.',
      'Assistente opcional e gratuito (perguntas sobre o programa e as regras de RH, sem dados pessoais), a configurar pelo Administrador no serviço da instituição.'
    ], correccoes: [
      'Word: a letra deixou de ficar pequena (passa a valer a configuração), há espaço entre parágrafos e os parágrafos já não começam com avanço.'
    ]
  },
  {
    v: '2.4.2', d: '2026-11-24', novidades: [], correccoes: [
      'A versão 2.4 não abria em alguns computadores: uma biblioteca usada para o PDF directo impedia o programa de arrancar. Foi substituída por uma ligação própria ao WebView2.'
    ], seguranca: []
  },
  {
    v: '2.4.1', d: '2026-11-24', novidades: [
      'Se estiver aberta uma versão mais antiga do programa, a versão nova pergunta se a pode fechar e abre logo a seguir (antes só avisava e não abria).'
    ], correccoes: [
      'As mensagens de aviso e de erro do arranque aparecem sempre por cima das outras janelas.'
    ], seguranca: ['Qualquer falha grave no arranque fica registada em dados\\registo.log, para diagnóstico.']
  },
  {
    v: '2.4.0', d: '2026-11-24', novidades: [
      'Janela própria do programa (Microsoft Edge WebView2, incluído no Windows 10 e 11): o SGRH-Marávia deixa de abrir no Edge e passa a ter a sua própria janela. Se o computador não tiver o componente, o programa continua a abrir no Edge.',
      'Os documentos Word e Excel, as cópias, a chave de recuperação e os pacotes são gravados com a janela «Guardar como» do Windows, na pasta que escolher (o programa lembra a última pasta). Depois de gravar: «Abrir» (no Word ou no Excel) e «Mostrar na pasta».',
      'PDF directo: «Imprimir» oferece «Guardar em PDF», criado sem a janela de impressão e com o Autor e as restantes propriedades preenchidas.',
      'Os anexos e os documentos da Biblioteca abrem no programa do Windows (Word, Excel, leitor de PDF). A chave .key pode ser escolhida directamente no computador.',
      'Gráficos verdadeiros do Word e do Excel: no Word, «Editar dados» abre os números; no Excel, o gráfico acompanha as células da folha «Gráficos». Novos botões Word em Relatórios e Estatísticas e em Evolução do Efectivo; gráficos no Excel da Evolução do Efectivo e da Prova de Vida.',
      'Ficha técnica em cada gráfico (botão ⓘ): fonte, data, forma de cálculo e total; acompanha o gráfico no Word, no PDF e no Excel. Ajuda contextual com a tecla F1.',
      'Pacote de dados por pen (.sgrhdados) em Cópias de Segurança: cifrado e conferido por SHA-256; ao abrir noutro computador os dados são fundidos registo a registo, com cópia de segurança antes.',
      'Qualidade dos Dados: catálogo das regras de validação com códigos (Q-01 a Q-24, por exemplo «Q-07 – NUIT sem 9 dígitos»), coluna «Código» e exportação do catálogo para Excel.'
    ], correccoes: [
      'A primeira procura de actualizações é feita logo ao abrir e ao entrar (antes podia demorar até 30 minutos); sem Internet volta a tentar de 5 em 5 minutos.',
      'Ao clicar num tipo do gráfico «Excepções abertas por tipo» a lista passa a ser filtrada correctamente.'
    ], seguranca: [
      'As funções de ficheiros da janela própria só funcionam no próprio computador, com sessão iniciada; só se podem abrir os ficheiros gravados pelo programa.',
      'O pacote de dados só abre com a chave dos dados da Repartição e é recusado se algum ficheiro não conferir.'
    ]
  },
  {
    v: '2.3.0', d: '2026-11-24', novidades: [
      'Dois níveis de Administrador: o Administrador máximo (Chefe da Repartição de RH) gere as contas, os códigos de ligação, a chave de recuperação, os restauros e as actualizações; o Administrador médio trabalha com os dados, sincroniza e vê os conflitos.',
      'Pacote de instalação: cópia do programa com a ligação escondida dentro. Num computador novo basta entrar com o utilizador e a palavra-passe – sem códigos e sem ficheiro de chave.',
      'A chave dos dados fica no Drive trancada com a palavra-passe de cada utilizador; contas desactivadas deixam de poder recuperar os dados.',
      'Actualizações automáticas: aviso de versão nova com as novidades, «Actualizar agora», «Mais tarde» ou «Ignorar esta versão»; actualizações obrigatórias com prazo; instalação sem mexer em pastas.',
      'Sincronização: opção «Perguntar antes de sincronizar».',
      'Importação pelos modelos Excel com cópia de segurança automática e botão «Desfazer».',
      'Acessibilidade: tamanho da letra, alto contraste e menos animações (botão das cores).',
      '«O que há de novo» com o registo de alterações.'
    ], correccoes: [], seguranca: ['As actualizações só são instaladas se a assinatura digital e o SHA-256 conferirem.']
  },
  {
    v: '2.2.1', d: '2026-11-23', novidades: ['A chave de recuperação pode ser colada a partir do Bloco de Notas.'], correccoes: [
      'As mensagens de falha da sincronização deixam de mostrar o endereço do serviço remoto e o texto técnico.',
      'Contas com o mesmo nome de utilizador em computadores diferentes (ex.: «admin») já não se substituem: a deste computador passa a «admin-2».',
      'Importar a chave deixou de dar «Failed to fetch».'], seguranca: ['O registo interno é limpo dos endereços escritos por versões anteriores.']
  },
  {
    v: '2.2.0', d: '2026-11-18', novidades: ['Sincronização entre computadores pelo Google Drive, cifrada.', 'Prova de Vida, Previdência Social (reservada), avaliação docente (Resolução n.º 19/2019) com radar de competências, evolução do efectivo, modelos Excel para todos os dados, documentos .docx, bloqueio do ecrã e recorte de fotografias.'], correccoes: ['Importação da Tabela Salarial Única.'], seguranca: []
  }
];

R.mostrarNovidades = function (desde) {
  const l = R.NOVIDADES.filter(n => !desde || R.compVersao(n.v, desde) > 0);
  const bloco = (t, xs, cls) => xs && xs.length ? `<h4 style="margin:10px 0 4px">${t}</h4><ul class="lista-simples">${xs.map(x => `<li>${R.esc(x)}</li>`).join('')}</ul>` : '';
  return R.modal({
    titulo: 'O Que Há de Novo', largura: 'largo', fecharFora: true,
    corpo: (l.length ? l : R.NOVIDADES).map(n => `<div class="cartao" style="margin:0 0 12px"><h3 style="margin:0">Versão ${R.esc(n.v)} <small class="mudo">· ${R.fd(n.d)}</small></h3>${bloco('Novidades', n.novidades)}${bloco('Correcções', n.correccoes)}${bloco('Segurança', n.seguranca)}</div>`).join(''),
    botoes: [{ l: 'Fechar', v: null }]
  });
};
R.mostrarNovidadesSeNova = async function () { const d = R._novidadesDesde; R._novidadesDesde = null; if (d) await R.mostrarNovidades(d); };
R.compVersao = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };

/* Depois de entrar: mostrar as novidades da versão (uma vez) e procurar actualizações */
R.depoisDeEntrar = function () {
  try {
    const visto = localStorage.getItem('sgrh-versao-vista');
    if (visto && R.compVersao(R.versao, visto) > 0) R._novidadesDesde = visto; // 2.7 – mostradas depois da palavra-passe e da visita (R.posEntrada)
    localStorage.setItem('sgrh-versao-vista', R.versao);
  } catch (e) { }
  clearTimeout(R._actT);
  // 2.4: a primeira procura é feita logo ao entrar (pede ao programa para procurar, se a última procura
  // tiver mais de 10 minutos); sem Internet volta a tentar de 5 em 5 minutos, depois de 30 em 30.
  let primeira = true;
  const ver = async () => {
    if (!R.eu) return;
    if (R._bloqueado) { R._actT = setTimeout(ver, 60000); return; }
    let e;
    try { e = await R.api(primeira ? '/api/actualizacao?seNecessario=1' : '/api/actualizacao', primeira ? { method: 'POST' } : {}); }
    catch (er) { R._actT = setTimeout(ver, 5 * 60000); return; }
    primeira = false;
    R.estadoAct = e;
    if (e.disponivel) R.avisarActualizacao(e);
    R._actT = setTimeout(ver, (e.erro || !e.verificadoEm ? 5 : 30) * 60000);
  };
  R._actT = setTimeout(ver, 1500);
};

R.avisarActualizacao = async function (e, forcar) {
  let ign = null, depois = 0;
  try { ign = localStorage.getItem('sgrh-act-ignorar'); depois = +localStorage.getItem('sgrh-act-depois') || 0; } catch (er) { }
  if (!forcar && !e.obrigatoria && (ign === e.versao || Date.now() < depois)) return;
  if (!forcar && e.obrigatoria && Date.now() < depois && !e.expirada) return;
  if (R._avisoActAberto) return; R._avisoActAberto = true;
  const prazo = e.obrigatoria ? (e.expirada ? '<div class="caixa-info perigo">O prazo terminou: a sincronização está suspensa até actualizar.</div>' : `<div class="caixa-info aviso">Actualização <b>obrigatória</b>: faltam <b>${e.diasRestantes}</b> dia(s) (até ${R.fd(e.prazo)}). Depois do prazo, o programa só sincroniza com a versão nova.</div>`) : '';
  const r = await R.modal({
    titulo: 'Nova versão do SGRH-Marávia: ' + e.versao, largura: 'largo',
    corpo: `<p style="margin-top:0">Tem a versão <b>${R.esc(e.actual)}</b>. Está disponível a versão <b>${R.esc(e.versao)}</b> (${R.fd((e.data || '').slice(0, 10))}, ${Math.round((e.tam || 0) / 1048576)} MB).</p>${prazo}
      <h4>Novidades</h4><div class="caixa-info" style="white-space:pre-wrap">${R.esc(e.notas || '–')}</div>
      <p class="mudo">A instalação transfere a versão nova, confirma a assinatura digital e o SHA-256, substitui o programa e reinicia-o. Os dados não são alterados.</p>`,
    botoes: [!e.obrigatoria ? { l: 'Ignorar Esta Versão', v: 'ignorar' } : null, { l: 'Mais Tarde', v: 'depois' }, { l: 'Actualizar Agora', cls: 'prim', v: 'agora' }].filter(Boolean)
  });
  R._avisoActAberto = false;
  try {
    if (r === 'ignorar') localStorage.setItem('sgrh-act-ignorar', e.versao);
    if (r === 'depois' || r == null) localStorage.setItem('sgrh-act-depois', String(Date.now() + (e.obrigatoria ? 4 : 24) * 3600000));
  } catch (er) { }
  if (r === 'agora') R.instalarActualizacao(e);
};

R.instalarActualizacao = async function (e) {
  const fundo = document.createElement('div'); fundo.className = 'ecra-bloqueio'; fundo.style.zIndex = 9500;
  fundo.innerHTML = `<div class="bloq-cartao act-cartao"><h2>A Actualizar para a Versão ${R.esc(e.versao)}</h2><p class="mudo" id="act-msg">A ligar à nuvem da Repartição…</p>
    <div class="progresso grande"><i id="act-b" style="width:1%"></i></div><div class="prog-linha"><b id="act-p">0%</b><span id="act-mb" class="mudo"></span></div><div class="prog-linha mudo"><span id="act-v"></span><span id="act-t"></span></div></div>`;
  document.body.appendChild(fundo);
  // 2.8 – barra com percentagem, MB, velocidade e tempo previsto
  let vista = 1; const pinta = async () => {
    if (!fundo.isConnected || R._actFim) return;
    try {
      const p = await fetch('/api/actualizacao/progresso').then(x => x.json());
      if (p.total) {
        const real = Math.min(100, Math.round(100 * p.feito / p.total)); const vel = p.segundos > 1 ? p.feito / p.segundos : 0;
        // 2.12 – a contagem é real (bytes recebidos durante cada parte); só suaviza a barra
        vista = Math.max(vista, real);
        R.$('#act-b').style.width = vista + '%'; R.$('#act-p').textContent = Math.floor(vista) + '%';
        R.$('#act-msg').textContent = p.fase.charAt(0).toUpperCase() + p.fase.slice(1) + '…';
        R.$('#act-mb').textContent = `cerca de ${R.num(p.feito / 1048576, 1)} de ${R.num(p.total / 1048576, 1)} MB`; // 2.13 – a contagem durante a transferência é estimada
        R.$('#act-v').textContent = vel ? R.num(vel * 8 / 1048576, 1) + ' Mbit/s' : '';
        R.$('#act-t').textContent = vel && vista < 100 ? 'faltam cerca de ' + R.fmtTempo((p.total - p.feito) / vel) : '';
      }
    } catch (er) { }
    setTimeout(pinta, 700);
  };
  R._actFim = false; pinta();
  try {
    const res = await R.api('/api/actualizacao/instalar', { method: 'POST' });
    R._actFim = true;
    if (res && res.aoFechar) { R.$('#act-b').style.width = '100%'; R.$('#act-p').textContent = '100%'; R.$('#act-msg').textContent = 'O Windows estava a usar o ficheiro do programa: a versão nova fica instalada ao fechar. O programa fecha agora e volta a abrir sozinho dentro de alguns segundos.'; return; } R.$('#act-b').style.width = '100%'; R.$('#act-p').textContent = '100%';
    R.$('#act-msg').textContent = 'Instalada. A reiniciar o programa…';
    for (let i = 0; i < 60; i++) {
      await new Promise(ok => setTimeout(ok, 1000));
      try { const st = await fetch('/api/estado').then(x => x.json()); if (st.versao === e.versao) { location.reload(); return; } } catch (er) { }
    }
    R.$('#act-msg').textContent = 'O programa demorou a reiniciar. Feche esta janela e abra o SGRH-Marávia de novo.';
  } catch (er) { R._actFim = true; fundo.remove(); R.erro(er); }
};

/* Cartão na página Sincronização */
R.desenharActualizacoes = async function (el, max) {
  if (!el) return;
  const desenhar = async (verificar) => {
    let e; try { e = await R.api('/api/actualizacao', verificar ? { method: 'POST' } : {}); } catch (er) { el.innerHTML = `<div class="caixa-info aviso">${R.esc(er.message)}</div>`; return; }
    const comp = e.computadores ? Object.values(e.computadores).sort((a, b) => (a.nome || '').localeCompare(b.nome || '')) : null;
    el.innerHTML = `<div class="estado-sync"><div><small>Versão instalada</small><b>${R.esc(e.actual)}</b></div><div><small>Versão publicada</small><b>${e.disponivel ? R.esc(e.versao) + (e.obrigatoria ? ' (obrigatória)' : '') : 'nenhuma mais recente'}</b></div><div><small>Última verificação</small><b>${e.verificadoEm ? R.fdh(e.verificadoEm) : '–'}</b></div></div>
      ${e.erro ? `<div class="caixa-info aviso">${R.esc(e.erro)}</div>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-a="ver">${R.ic('refresh-cw', 'p')} Procurar Agora</button>${e.disponivel ? '<button class="btn prim" data-a="inst">Ver e Instalar a Versão Nova</button>' : ''}<button class="btn" data-a="nov">O que Há de Novo</button>${max ? '<button class="btn" data-a="pub">' + R.ic('upload', 'p') + ' Publicar uma Versão</button>' : ''}</div>
      ${comp ? `<h4>Computadores</h4><table class="tab"><thead><tr><th>Computador</th><th>Versão</th><th>Visto em</th></tr></thead><tbody>${comp.map(c => `<tr><td>${R.esc(c.nome)}</td><td>${R.esc(c.versao)} ${e.disponivel && R.compVersao(e.versao, c.versao) > 0 ? '<span class="etiqueta lar">por actualizar</span>' : '<span class="etiqueta verde">actualizado</span>'}</td><td>${R.fd(c.data)}</td></tr>`).join('')}</tbody></table>` : ''}`;
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'ver') { el.innerHTML = '<div class="vazio">A procurar…</div>'; desenhar(true); }
      if (a === 'inst') R.avisarActualizacao(e, true);
      if (a === 'nov') R.mostrarNovidades();
      if (a === 'pub') R.publicarActualizacao().then(ok => ok && desenhar(true));
    });
  };
  desenhar(false);
};

R.publicarActualizacao = async function () {
  let ok = false;
  await R.modal({
    titulo: 'Publicar uma versão nova', largura: 'largo',
    corpo: `<p class="mudo" style="margin-top:0">A versão fica disponível para todos os computadores ligados. É assinada com a <b>chave de publicação</b> (ficheiro <kbd>SGRH-chave-de-publicacao.key</kbd>, guardado só pelo Administrador máximo).</p>
      <div id="pub-f">${R.form([{ k: 'versao', l: 'Número da versão (ex.: 2.3.1)', req: true, w: 2 }, { k: 'obrigatoria', l: 'Actualização obrigatória', t: 'check', w: 2 }, { k: 'prazoDias', l: 'Prazo (dias) para as obrigatórias', t: 'number', w: 2 }, { k: 'notas', l: 'Novidades (o que muda nesta versão)', t: 'textarea', linhas: 5, req: true, w: 6 }], { prazoDias: 7 })}
      <div class="form"><div class="campo w3"><label>Programa novo (.exe)</label><input type="file" id="pub-exe" accept=".exe"></div><div class="campo w3"><label>Chave de publicação (.key)</label><input type="file" id="pub-k" accept=".key,.txt"></div></div></div><div id="pub-res"></div>`,
    botoes: [{ l: 'Cancelar', v: null }, {
      l: 'Publicar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m)) return false;
        const d = R.lerForm(m.querySelector('#pub-f')); const exe = m.querySelector('#pub-exe').files[0], k = m.querySelector('#pub-k').files[0];
        if (!exe || !k) { R.aviso('Escolha o programa e a chave de publicação.', 'erro'); return false; }
        let kt; try { kt = await k.text(); } catch (e) { R.aviso('Não foi possível ler a chave de publicação.', 'erro'); return false; }
        m.querySelector('#pub-res').innerHTML = '<div class="caixa-info">A enviar o programa… pode demorar alguns minutos.</div>';
        await R.enviarFicheiro('/api/actualizacao/publicar', { versao: d.versao, obrigatoria: d.obrigatoria ? 'true' : 'false', prazoDias: d.prazoDias || 7, notas: d.notas, chaveTexto: kt, exe });
        R.aviso('Versão ' + d.versao + ' publicada.', 'ok'); ok = true;
      }
    }]
  });
  return ok;
};

/* Pedido de sincronização (modo «Perguntar antes de sincronizar») */
R.perguntarSincronizar = async function () {
  if (R._pergSync || R.$('#modais').children.length) return; R._pergSync = true;
  const r = await R.modal({ titulo: 'Sincronizar Agora?', largura: 'estreito', corpo: '<p style="margin-top:0">Há alterações para enviar ou receber dos outros computadores. Sincronizar agora?</p>', botoes: [{ l: 'Mais Tarde', v: 'n' }, { l: 'Sincronizar', cls: 'prim', v: 's' }] });
  R._pergSync = false;
  try { await R.api('/api/sync/agora' + (r === 's' ? '' : '?adiar=1'), { method: 'POST' }); if (r === 's') R.aviso('Sincronização iniciada.'); } catch (e) { R.erro(e); }
};

/* Acessibilidade: tamanho da letra, alto contraste e menos animações (guardado neste computador) */
R.aplicarAcessibilidade = function () {
  let a = {}; try { a = JSON.parse(localStorage.getItem('sgrh-acess') || '{}'); } catch (e) { }
  const h = document.documentElement;
  h.style.fontSize = a.letra ? a.letra + '%' : '';
  h.classList.toggle('alto-contraste', !!a.contraste);
  h.classList.toggle('menos-animacoes', !!a.animacoes);
  return a;
};
R.opcoesAcessibilidade = async function () {
  const a = R.aplicarAcessibilidade();
  const r = await R.modal({
    titulo: 'Leitura e acessibilidade', largura: 'estreito',
    corpo: R.form([{ k: 'letra', l: 'Tamanho da letra', t: 'select', op: [['', 'Normal'], ['110', 'Grande (110%)'], ['125', 'Muito grande (125%)'], ['90', 'Pequena (90%)']], w: 6 }, { k: 'contraste', l: 'Alto contraste', t: 'check', w: 6 }, { k: 'animacoes', l: 'Reduzir animações', t: 'check', w: 6 }], a),
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Aplicar', cls: 'prim', acc: m => { try { localStorage.setItem('sgrh-acess', JSON.stringify(R.lerForm(m))); } catch (e) { } R.aplicarAcessibilidade(); } }]
  });
  return r;
};
R.aplicarAcessibilidade();

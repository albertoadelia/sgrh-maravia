/* SGRH-Marávia – regras de negócio (EGFAE, SCR 2025, SAD 2026) e listas de referência */
'use strict';

R.CFG_PADRAO = {
  idadeAposentacao: 65,          // Lei n.º 10/2026 (altera o art. 176 do EGFAE): 65 anos, ambos os sexos
  diasAvisoProrrogacao: 90,      // pedido de prorrogação 90 dias antes do limite
  diasFerias: 30,
  anosMinEscalao: 2,             // Decreto n.º 36/2025, art. 11
  anosMinUltimoEscalao: 2,       // Decreto n.º 36/2025, art. 10
  cargaHorariaDocente: 24,
  racioAlunoTurma: 50,
  diasDevolucaoProcesso: 5,
  diasProcessoParado: 15,        // expediente parado no mesmo estágio (alerta)
  tabelaSalarial: {},            // { "12": {A: 0, B: 0, C: 0}, ... } – preencher com a TSU em vigor
  autorDocumentos: 'Alberto Adélia Manhice',
  instituicao: {
    republica: 'REPÚBLICA DE MOÇAMBIQUE', provincia: 'PROVÍNCIA DE TETE', governo: 'GOVERNO DO DISTRITO DE MARÁVIA',
    servico: 'SERVIÇO DISTRITAL DE EDUCAÇÃO, JUVENTUDE E TECNOLOGIA', reparticao: 'REPARTIÇÃO DE RECURSOS HUMANOS',
    sigla: 'SDEJT-Marávia', local: 'Fíngoe', director: '', cargoDirector: 'O Director do Serviço Distrital',
    chefeRH: '', cargoChefeRH: 'O Chefe da Repartição de Recursos Humanos', logotipo: ''
  }
};

/* Regras aplicadas pelo sistema, com fonte normativa e parâmetros (relatório técnico, secção 7).
   O resultado dos cálculos é uma indicação técnica sujeita a confirmação por pessoa competente. */
R.REGRAS = [
  { id: 'apos', area: 'Aposentação', regra: 'Aposentação obrigatória por limite de idade', calculo: 'Data de nascimento + idade limite (parâmetro «idadeAposentacao»)', param: () => R.cfg.idadeAposentacao + ' anos, ambos os sexos', fonte: 'Lei n.º 10/2026, de 29 de Junho (altera o art. 176 da Lei n.º 4/2022 – EGFAE)', vigencia: 'Desde Junho de 2026', ver: '#/aposentacoes' },
  { id: 'prorrog', area: 'Aposentação', regra: 'Aviso para pedido de prorrogação', calculo: 'Alerta quando faltam menos de N dias para o limite de idade', param: () => R.cfg.diasAvisoProrrogacao + ' dias', fonte: 'Lei n.º 10/2026 (prorrogação anual, só para as carreiras de regime especial previstas)', vigencia: 'Desde Junho de 2026', ver: '#/aposentacoes' },
  { id: 'prog', area: 'Carreira', regra: 'Progressão (mudança de escalão C→B→A dentro do nível)', calculo: 'Tempo no escalão ≥ parâmetro; avaliação ≥ Bom nos 2 últimos anos; avaliação de potencial; cabimento', param: () => R.cfg.anosMinEscalao + ' anos no escalão', fonte: 'Decreto n.º 36/2025, de 28 de Outubro (SCR), art. 11', vigencia: 'Desde 28/10/2025', ver: '#/carreira' },
  { id: 'prom', area: 'Carreira', regra: 'Promoção (nível seguinte, escalão C – o mais baixo)', calculo: 'Tempo no último escalão (A) ≥ parâmetro; avaliação ≥ Muito Bom nos 3 últimos anos; concurso; cabimento', param: () => R.cfg.anosMinUltimoEscalao + ' anos no escalão A (o último)', fonte: 'Decreto n.º 36/2025 (SCR), art. 10', vigencia: 'Desde 28/10/2025', ver: '#/carreira' },
  { id: 'mud', area: 'Carreira', regra: 'Mudança de carreira (indicação)', calculo: 'Nível académico superior ao exigido pela carreira actual', param: () => 'Tabela de habilitações por carreira', fonte: 'Decreto n.º 36/2025 (SCR), art. 20', vigencia: 'Desde 28/10/2025', ver: '#/carreira' },
  { id: 'niveis', area: 'Carreira', regra: 'Intervalo de níveis salariais por carreira', calculo: 'Níveis 1 a 21; escalões A, B e C', param: () => R.CARREIRAS.length + ' carreiras configuradas', fonte: 'Decreto n.º 36/2025, Anexos I e II; Lei n.º 5/2022 (TSU)', vigencia: 'Desde 28/10/2025', ver: '#/carreira' },
  { id: 'pot', area: 'Carreira', regra: 'Avaliação de potencial', calculo: 'Tempo na AP (5/20/25), na carreira (15/35/50), no escalão (20/50/80), habilitações (10–75), formação não formal (25–100), desempenho (30/70/150)', param: () => 'Anexo V', fonte: 'Decreto n.º 36/2025, arts. 12–16 e Anexos IV e V', vigencia: 'Desde 28/10/2025', ver: '#/carreira' },
  { id: 'sad', area: 'Desempenho', regra: 'Classificação final do desempenho', calculo: 'Média das avaliações semestrais; grupo = média dos critérios × peso; Excelente 19–20, Muito Bom 17–18, Bom 14–16, Regular 10–13, Mau 0–9', param: () => 'Pesos 50/35/15 (70/30 para o pessoal de apoio)', fonte: 'Decreto n.º 69/2026, de 6 de Novembro (SAD), arts. 15, 16 e 21 e Anexos', vigencia: 'Desde 06/11/2026', ver: '#/avaliacao' },
  { id: 'sadprazos', area: 'Desempenho', regra: 'Prazos do ciclo de avaliação', calculo: 'Plano individual 1/11–15/12; intermédias 30/6–15/7 e 31/12–15/1; classificação até 28/2; homologação até 31/3', param: () => 'Calendário anual', fonte: 'Decreto n.º 69/2026, arts. 9, 13, 15 e 17', vigencia: 'Desde 06/11/2026', ver: '#/agenda' },
  { id: 'ferias', area: 'Assiduidade', regra: 'Dias de férias por ano', calculo: 'Saldo = dias anuais − dias gozados (dias úteis, excluindo feriados nacionais)', param: () => R.cfg.diasFerias + ' dias', fonte: 'EGFAE (Lei n.º 4/2022) e regulamento', vigencia: 'Parâmetro configurável', ver: '#/assiduidade' },
  { id: 'subst', area: 'Funções de direcção', regra: 'Substituição e acumulação', calculo: 'Substituição até 365 dias (vencimento da função a partir de 30 dias); acumulação até 180 dias com subsídio de disponibilidade', param: () => '365 / 180 dias', fonte: 'Decreto n.º 36/2025, arts. 24 e 25', vigencia: 'Desde 28/10/2025', ver: '#/documentos' },
  { id: 'proc', area: 'Arquivo', regra: 'Devolução do processo individual', calculo: 'Alerta quando o processo não regressa ao arquivo no prazo', param: () => R.cfg.diasDevolucaoProcesso + ' dias', fonte: 'Módulo POEMA de Recursos Humanos, Sessão 5 (boas práticas)', vigencia: 'Parâmetro interno', ver: '#/processos' },
  { id: 'trami', area: 'Expediente', regra: 'Processo parado', calculo: 'Alerta quando um expediente fica no mesmo estágio mais de N dias', param: () => R.cfg.diasProcessoParado + ' dias', fonte: 'Relatório técnico de análise (secção 4.2) – regra interna', vigencia: 'Parâmetro interno', ver: '#/tramitacao' },
  { id: 'nec', area: 'Planificação', regra: 'Necessidade de professores', calculo: 'EP: alunos ÷ rácio = turmas = professores; ES: turmas × horas ÷ CHO; a contratar = necessários − existentes + bolseiros − 2º turno/horas extra', param: () => 'Rácio ' + R.cfg.racioAlunoTurma + '; CHO ' + R.cfg.cargaHorariaDocente + ' h', fonte: 'Módulo POEMA de Recursos Humanos, Sessão 3', vigencia: 'Método de planificação', ver: '#/planificacao' },
];

/* Carreiras – Anexos I e II do Regulamento do SCR (Decreto n.º 36/2025). Níveis salariais mínimo e máximo. */
R.CARREIRAS = [
  // Regime especial – Educação
  { n: 'Especialista de Educação', r: 'Especial', g: 'Educação', min: 16, max: 21, sad: 'tecnico', hab: 'Mestrado' },
  { n: 'Instrutor e Técnico Pedagógico N1', r: 'Especial', g: 'Educação', min: 13, max: 16, sad: 'tecnico', hab: 'Licenciatura' },
  { n: 'Instrutor e Técnico Pedagógico N2', r: 'Especial', g: 'Educação', min: 9, max: 11, sad: 'tecnico', hab: 'Licenciatura' },
  { n: 'Instrutor e Técnico Pedagógico N3', r: 'Especial', g: 'Educação', min: 7, max: 11, sad: 'tecnico', hab: 'Médio' },
  { n: 'Instrutor e Técnico Pedagógico N4', r: 'Especial', g: 'Educação', min: 6, max: 10, sad: 'tecnico', hab: 'Básico' },
  { n: 'Docente N1', r: 'Especial', g: 'Educação', min: 12, max: 16, sad: 'tecnico', hab: 'Licenciatura', docente: true },
  { n: 'Docente N2', r: 'Especial', g: 'Educação', min: 8, max: 10, sad: 'tecnico', hab: 'Licenciatura', docente: true },
  { n: 'Docente N3', r: 'Especial', g: 'Educação', min: 6, max: 10, sad: 'tecnico', hab: 'Médio', docente: true },
  { n: 'Docente N4', r: 'Especial', g: 'Educação', min: 5, max: 9, sad: 'tecnico', hab: 'Básico', docente: true },
  { n: 'Docente N5', r: 'Especial', g: 'Educação', min: 4, max: 8, sad: 'tecnico', hab: 'Primário', docente: true },
  // Regime geral
  { n: 'Especialista', r: 'Geral', g: 'Regime geral', min: 15, max: 21, sad: 'tecnico', hab: 'Mestrado' },
  { n: 'Técnico Superior de Administração Pública N1', r: 'Geral', g: 'Regime geral', min: 11, max: 15, sad: 'tecnico', hab: 'Licenciatura' },
  { n: 'Técnico Superior N1', r: 'Geral', g: 'Regime geral', min: 11, max: 15, sad: 'tecnico', hab: 'Licenciatura' },
  { n: 'Técnico Superior de Documentação e Informação N1', r: 'Geral', g: 'Regime geral', min: 11, max: 15, sad: 'tecnico', hab: 'Licenciatura' },
  { n: 'Técnico Superior de Administração Pública N2', r: 'Geral', g: 'Regime geral', min: 9, max: 11, sad: 'tecnico', hab: 'Licenciatura' },
  { n: 'Técnico Superior N2', r: 'Geral', g: 'Regime geral', min: 9, max: 11, sad: 'tecnico', hab: 'Licenciatura' },
  { n: 'Técnico Especializado', r: 'Geral', g: 'Regime geral', min: 6, max: 10, sad: 'tecnico', hab: 'Médio' },
  { n: 'Técnico Profissional em Administração Pública', r: 'Geral', g: 'Regime geral', min: 5, max: 9, sad: 'tecnico', hab: 'Médio' },
  { n: 'Técnico Profissional de Documentação e Informação', r: 'Geral', g: 'Regime geral', min: 5, max: 9, sad: 'tecnico', hab: 'Médio' },
  { n: 'Técnico Profissional', r: 'Geral', g: 'Regime geral', min: 5, max: 9, sad: 'tecnico', hab: 'Médio' },
  { n: 'Técnico', r: 'Geral', g: 'Regime geral', min: 3, max: 7, sad: 'tecnico', hab: 'Médio' },
  { n: 'Assistente Técnico', r: 'Geral', g: 'Regime geral', min: 2, max: 6, sad: 'apoio', hab: 'Básico' },
  { n: 'Agente Técnico', r: 'Geral', g: 'Regime geral', min: 2, max: 6, sad: 'apoio', hab: 'Básico' },
  { n: 'Auxiliar Administrativo', r: 'Geral', g: 'Regime geral', min: 1, max: 5, sad: 'apoio', hab: 'Primário' },
  { n: 'Operário', r: 'Geral', g: 'Regime geral', min: 1, max: 5, sad: 'apoio', hab: 'Primário' },
  { n: 'Agente de Serviço', r: 'Geral', g: 'Regime geral', min: 1, max: 5, sad: 'apoio', hab: 'Primário' },
  { n: 'Auxiliar', r: 'Geral', g: 'Regime geral', min: 1, max: 5, sad: 'apoio', hab: 'Primário' },
];
R.carreira = nome => R.CARREIRAS.find(c => c.n === nome) || null;
R.eDocente = f => { const c = R.carreira(f.carreira); return !!(c && c.docente) || /docente/i.test(f.carreira || ''); };

/* Escalões pela ordem da progressão: entra-se no escalão C (o mais baixo) e progride-se C → B → A; o escalão A é o
   último (o mais alto) do nível. Fonte: Decretos n.ºs 1/2023 e 2/2023, de 17 de Janeiro (C < B < A) e Decreto n.º 36/2025, art. 10
   («a promoção ocorre para o escalão mais baixo do nível salarial imediatamente superior»). */
R.ESCALOES = ['C', 'B', 'A'];
R.ESC_PRIMEIRO = 'C'; R.ESC_ULTIMO = 'A';
/* Tabela Salarial Única em vigor – vencimento por nível e escalão (MT), Decreto n.º 1/2023, de 17 de Janeiro (e Decreto n.º 2/2023, mesmo BR)
   (BR n.º 11, I Série), que altera o Anexo I do Decreto n.º 32/2022. Usada sempre que a configuração não tiver
   outra tabela; pode ser substituída em Administração › Configuração quando sair uma nova. */
R.TSU_FONTE = 'Decreto n.º 1/2023, de 17 de Janeiro (BR n.º 11, I Série) – vencimentos por nível e escalão, iguais ao Anexo I da TSU na redacção do Decreto n.º 2/2023, do mesmo Boletim';
R.TSU_2023 = (() => { const v = { 21: [121758, 126758, 131758], 20: [105758, 107758, 109758], 19: [93758, 95758, 97758], 18: [81758, 83758, 85758], 17: [69758, 71758, 73758], 16: [60758, 61258, 61758], 15: [54758, 55258, 55758], 14: [48758, 49258, 49758], 13: [42758, 43258, 43758], 12: [37758, 38258, 38758], 11: [30958, 31358, 31758], 10: [27658, 28058, 28458], 9: [24358, 24758, 25158], 8: [21058, 21458, 21858], 7: [19258, 19658, 20058], 6: [17758, 18008, 18258], 5: [16508, 16758, 17008], 4: [14758, 15258, 15758], 3: [12758, 13258, 13758], 2: [10758, 11258, 11758], 1: [8758, 9258, 9758] }; const t = {}; Object.entries(v).forEach(([n, [c, b, a]]) => { t[n] = { C: c, B: b, A: a }; }); return t; })();
/* normaliza a configuração recebida: tabela da TSU em vigor quando vazia; cargo do Director no singular */
R.normCfg = c => {
  if (!c.tabelaSalarial || !Object.keys(c.tabelaSalarial).length) { c.tabelaSalarial = JSON.parse(JSON.stringify(R.TSU_2023)); c.tabelaSalarialFonte = R.TSU_FONTE; c._tsuPadrao = true; }
  const i = c.instituicao || {};
  if (i.cargoDirector) i.cargoDirector = i.cargoDirector.replace(/Director(a?) dos Serviços Distritais/, 'Director$1 do Serviço Distrital');
  // 2.11 – corpo dos documentos com entrelinha 1,5 (o cabeçalho institucional fica a 1,15)
  // 2.12 – margens de 2,5 cm em todos os lados (os antigos 3 e 2 eram os valores por omissão)
  if (c.docs && !c.docs.v212) { if (+c.docs.mEsq === 3 && +c.docs.mDir === 2) { c.docs.mEsq = 2.5; c.docs.mDir = 2.5; } if (!c.docs.alinhamento) c.docs.alinhamento = 'justify'; c.docs.v212 = true; }
  if (c.docs && !c.docs.v211) { if (!c.docs.entrelinha || +c.docs.entrelinha === 1.15) c.docs.entrelinha = 1.5; c.docs.v211 = true; }
  return c;
};
R.CLASSES_ANTIGAS = ['A', 'B', 'C', 'E', 'U'];
R.SEXOS = [['M', 'Masculino'], ['F', 'Feminino']];
R.SITUACOES = ['Activo', 'Transferido', 'Destacado', 'Licença ilimitada', 'Aposentado', 'Falecido', 'Expulso', 'Demitido', 'Exonerado', 'Desligado', 'Abandono', 'Contrato rescindido', 'Situação irregular'];
R.SITUACOES_ACTIVAS = ['Activo', 'Destacado'];
R.PROVIMENTOS = ['Quadro Definitivo', 'Quadro Provisório', 'Contratado', 'Agente do Estado (contrato)', 'Eventual', 'Outro'];
// Relação com o quadro (modelo POEMA / e-SIP)
R.RELACAO_QUADRO = ['AQ: desempenho normal', 'AQ: de férias ou em falta', 'AQ: comissão/substituição/acumulação', 'AFQ: trabalhador-estudante', 'AFQ: licença especial', 'AFQ: serviço militar', 'AFQ: doença (1-6 meses)', 'AFQ: regime de destacamento', 'InQ: acompanhamento de cônjuge (até 1 ano)', 'InQ: doença (6-12 meses)', 'InQ: em prisão preventiva', 'InFQ: acompanhamento de cônjuge (1+ ano)', 'InFQ: regime especial', 'InFQ: licença ilimitada', 'InFQ: aposentado', 'InFQ: pena de prisão', 'Supranumerário', 'Outro'];
R.NIVEIS_ACAD = ['Primário', 'Básico', 'Médio', 'Licenciatura', 'Mestrado', 'Doutoramento'];
R.HAB_LITERARIAS = ['4ª Classe', '5ª Classe', '6ª Classe', '7ª Classe', '9ª Classe', '10ª Classe', '11ª Classe', '12ª Classe', 'Bacharelato', 'Licenciatura', 'Mestrado', 'Doutoramento'];
R.HAB_PROF = ['Sem formação profissional', '6ª+1', '7ª+3', '9ª+2', '9ª+3', '10ª+1', '10ª+2', '10ª+3', '12ª+1', '12ª+2', '12ª+3', 'Magistério Primário', 'Bacharelato', 'Licenciatura', 'Mestrado', 'Doutoramento'];
R.ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'União de facto', 'Divorciado(a)', 'Viúvo(a)'];
R.PROVINCIAS = ['Cabo Delgado', 'Gaza', 'Inhambane', 'Manica', 'Maputo', 'Maputo Cidade', 'Nampula', 'Niassa', 'Sofala', 'Tete', 'Zambézia', 'Estrangeiro'];
R.FUNCOES = ['Professor', 'Director de Escola', 'Director Adjunto Pedagógico', 'Director Adjunto Administrativo', 'Chefe de Secretaria', 'Director do Serviço Distrital', 'Chefe de Repartição', 'Técnico', 'Supervisor/Inspector', 'Coordenador de ZIP', 'Bibliotecário', 'Agente de Serviço', 'Guarda', 'Motorista', 'Bolseiro', 'Tutor', 'Outro'];
R.CARGOS_UTILIZADOR = ['Chefe da Repartição de Recursos Humanos', 'Técnico de Recursos Humanos', 'Técnico da Previdência Social', 'Gestor Financeiro', 'Ponto Focal de Saúde e HIV/SIDA', 'Director do Serviço Distrital', 'Chefe da Repartição de Administração e Finanças', 'Chefe da Repartição Pedagógica', 'Técnico de Estatística', 'Técnico Administrativo', 'Secretário(a)', 'Outro'];
R.FUNCOES_CHEFIA = /director|chefe|dap\b|dae\b|coordenador|dir\b|dir[\s-]|delegad/i;
R.DISCIPLINAS = ['Classes 1–3 (EP)', 'Classes 4–6 (EP)', 'Bloco 1', 'Bloco 2', 'Bloco 3', 'Português', 'Inglês', 'Francês', 'Matemática', 'Física', 'Química', 'Biologia', 'Geografia', 'História', 'Filosofia', 'Educação Física', 'Educação Visual', 'Educação Musical', 'Agro-pecuária', 'Empreendedorismo', 'TIC', 'Línguas Moçambicanas', 'Educação de Adultos', 'Gestão Escolar', 'NA'];
R.SECTORES = ['Direcção', 'Repartição de Recursos Humanos', 'Repartição de Administração e Planificação', 'Repartição de Ensino Geral', 'Repartição de Cultura, Juventude e Desporto', 'Secretaria', 'Planificação', 'Biblioteca', 'Supervisão / Inspecção'];

/* Movimentos e actos administrativos */
R.TIPOS_MOV = [
  { t: 'Nomeação provisória', g: 'Ingresso e provimento', efeito: { tipoProvimento: 'Quadro Provisório' } },
  { t: 'Nomeação definitiva', g: 'Ingresso e provimento', efeito: { tipoProvimento: 'Quadro Definitivo' } },
  { t: 'Contratação', g: 'Ingresso e provimento', efeito: { tipoProvimento: 'Contratado', situacao: 'Activo' } },
  { t: 'Renovação de contrato', g: 'Ingresso e provimento' },
  { t: 'Progressão', g: 'Desenvolvimento profissional', campos: ['escalaoTSU'] },
  { t: 'Promoção', g: 'Desenvolvimento profissional', campos: ['nivelTSU', 'escalaoTSU'] },
  { t: 'Mudança de carreira', g: 'Desenvolvimento profissional', campos: ['carreira', 'nivelTSU', 'escalaoTSU'] },
  { t: 'Conversão de carreira', g: 'Desenvolvimento profissional', campos: ['carreira', 'nivelTSU', 'escalaoTSU'] },
  { t: 'Enquadramento na TSU', g: 'Desenvolvimento profissional', campos: ['nivelTSU', 'escalaoTSU'] },
  { t: 'Nomeação em comissão de serviço', g: 'Funções de direcção e chefia', campos: ['funcao'], efeito: { relacaoQuadro: 'AQ: comissão/substituição/acumulação' } },
  { t: 'Cessação de comissão de serviço', g: 'Funções de direcção e chefia', campos: ['funcao'], efeito: { relacaoQuadro: 'AQ: desempenho normal' } },
  { t: 'Substituição', g: 'Funções de direcção e chefia' },
  { t: 'Acumulação de funções', g: 'Funções de direcção e chefia' },
  { t: 'Colocação / afectação', g: 'Mobilidade', campos: ['unidadeId', 'funcao'] },
  { t: 'Transferência (entrada)', g: 'Mobilidade', campos: ['unidadeId'], efeito: { situacao: 'Activo' } },
  { t: 'Transferência (saída)', g: 'Mobilidade', efeito: { situacao: 'Transferido' } },
  { t: 'Destacamento', g: 'Mobilidade', efeito: { situacao: 'Destacado', relacaoQuadro: 'AFQ: regime de destacamento' } },
  { t: 'Regresso de destacamento', g: 'Mobilidade', efeito: { situacao: 'Activo', relacaoQuadro: 'AQ: desempenho normal' } },
  { t: 'Licença ilimitada', g: 'Situação', efeito: { situacao: 'Licença ilimitada', relacaoQuadro: 'InFQ: licença ilimitada' } },
  { t: 'Regresso ao serviço', g: 'Situação', efeito: { situacao: 'Activo', relacaoQuadro: 'AQ: desempenho normal' } },
  { t: 'Aposentação', g: 'Cessação de funções', efeito: { situacao: 'Aposentado', relacaoQuadro: 'InFQ: aposentado' } },
  { t: 'Falecimento', g: 'Cessação de funções', efeito: { situacao: 'Falecido' } },
  { t: 'Expulsão', g: 'Cessação de funções', efeito: { situacao: 'Expulso' } },
  { t: 'Demissão', g: 'Cessação de funções', efeito: { situacao: 'Demitido' } },
  { t: 'Exoneração', g: 'Cessação de funções', efeito: { situacao: 'Exonerado' } },
  { t: 'Rescisão de contrato', g: 'Cessação de funções', efeito: { situacao: 'Contrato rescindido' } },
  { t: 'Abandono de lugar', g: 'Cessação de funções', efeito: { situacao: 'Abandono' } },
  { t: 'Readmissão / reintegração', g: 'Situação', efeito: { situacao: 'Activo' } },
  { t: 'Processo disciplinar', g: 'Disciplina' },
  { t: 'Louvor / distinção', g: 'Disciplina' },
  { t: 'Transferência (saída) do sector', g: 'Mobilidade', efeito: { situacao: 'Transferido' } },
  { t: 'Outro acto', g: 'Outros' },
];
R.ESTADOS_MOV = ['Proposto', 'Em tramitação', 'Submetido ao Tribunal Administrativo', 'Visado', 'Concluído', 'Indeferido', 'Anulado'];

/* Ausências (EGFAE e prática dos SDEJT) */
R.TIPOS_AUS = ['Férias', 'Falta justificada', 'Falta injustificada', 'Atraso', 'Licença por doença', 'Junta de saúde', 'Licença de maternidade', 'Licença de paternidade', 'Licença para estudos', 'Licença registada (sem vencimento)', 'Dispensa de serviço', 'Luto', 'Casamento', 'Missão de serviço', 'Outro'];

/* SAD – Decreto n.º 69/2026, art. 21 e Anexos (fichas de avaliação) */
R.SAD = {
  direccao: {
    nome: 'Pessoal em funções de Direcção, Chefia e Confiança',
    grupos: [
      { g: 'I', t: 'Alcance dos resultados e cumprimento das metas', peso: 0.50, c: ['Cumprimento de objectivos, políticas, estratégias e planos', 'Cumprimento de metas', 'Cumprimento de prazos', 'Qualidade dos resultados', 'Responsabilidade'] },
      { g: 'II', t: 'Competências, capacidades e habilidades', peso: 0.35, c: ['Criatividade', 'Inovação', 'Competência de liderança', 'Competência técnica', 'Competência de gestão', 'Comunicação', 'Capacidade de trabalho em equipa', 'Aproveitamento em programas de formação', 'Competências reveladas após a formação'] },
      { g: 'III', t: 'Comportamentos e atitudes', peso: 0.15, c: ['Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e postura', 'Uso e conservação dos meios'] },
    ]
  },
  tecnico: {
    nome: 'Pessoal Técnico e Administrativo (inclui carreiras docentes)',
    grupos: [
      { g: 'I', t: 'Alcance dos resultados e cumprimento das metas', peso: 0.50, c: ['Cumprimento de objectivos, políticas, estratégias e planos', 'Cumprimento de metas', 'Cumprimento de prazos', 'Qualidade dos resultados', 'Responsabilidade'] },
      { g: 'II', t: 'Competências, capacidades e habilidades', peso: 0.35, c: ['Criatividade', 'Inovação', 'Competência técnica', 'Comunicação', 'Capacidade de trabalho em equipa'] },
      { g: 'III', t: 'Comportamento e atitudes', peso: 0.15, c: ['Aproveitamento em programas de formação', 'Competências reveladas após a formação', 'Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e postura', 'Uso e conservação dos meios'] },
    ]
  },
  apoio: {
    nome: 'Pessoal de Apoio Geral e Técnico',
    grupos: [
      { g: 'I', t: 'Alcance dos resultados e cumprimento das metas', peso: 0.70, c: ['Cumprimento dos objectivos da unidade orgânica', 'Cumprimento das metas', 'Cumprimento de prazos', 'Qualidade dos resultados', 'Uso e conservação dos meios', 'Aproveitamento em programas de formação', 'Competências reveladas após a formação'] },
      { g: 'II', t: 'Comportamentos e atitudes', peso: 0.30, c: ['Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e postura'] },
    ]
  }
};
/* Ficha de Classificação Anual do Pessoal Docente – Resolução n.º 19/2019, de 21 de Novembro
   (BR n.º 225, I Série). Aplica-se aos professores em sala de aula; os docentes em funções
   administrativas são avaliados na ficha do pessoal técnico e administrativo. Classificação anual:
   Grupo I = soma/7 × 0,70; Grupo II = soma/5 × 0,20; Grupo III = soma/2 × 0,10. */
R.SAD.docente = {
  nome: 'Pessoal Docente em sala de aula (Resolução n.º 19/2019)', anual: true,
  grupos: [
    { g: 'I', t: 'Processo e resultados de ensino e aprendizagem', peso: 0.70, c: ['Planificação do PEA', 'Domínio dos conteúdos da sua área de actividade', 'Uso de métodos no PEA', 'Avaliação no PEA', 'Produção, utilização, conservação e actualização de materiais didácticos', 'Resultados de aprendizagem dos alunos', 'Organização e participação em actividades co-curriculares'] },
    { g: 'II', t: 'Conduta, ética e deontologia profissional', peso: 0.20, c: ['Cumprimento dos prazos', 'Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e compostura'] },
    { g: 'III', t: 'Desenvolvimento e formação profissional', peso: 0.10, c: ['Auto-formação profissional', 'Competências reveladas após a formação'] },
  ]
};
/* 2.14.3 (102) – Ficha de Classificação Anual, modelo antigo usado no SDEJT-Marávia até cerca de
   2018–2019 (anual, escala 0–20). Não há diploma na Biblioteca que a descreva: os critérios e os
   pesos seguem a folha de classificação em papel em uso no SDEJT (Biblioteca › Modelos); as menções
   são as da tabela R.CLASSIF. A classificação final é a média ponderada dos grupos. */
R.SAD.antiga = {
  nome: 'Ficha de Classificação Anual (modelo antigo, até cerca de 2018–2019)', anual: true,
  grupos: [
    { g: 'I', t: 'Rendimento e qualidade do trabalho', peso: 0.60, c: ['Conhecimento da matéria ou da função', 'Qualidade do trabalho', 'Cumprimento das tarefas e dos prazos', 'Espírito de iniciativa'] },
    { g: 'II', t: 'Assiduidade e pontualidade', peso: 0.25, c: ['Assiduidade', 'Pontualidade'] },
    { g: 'III', t: 'Comportamento e disciplina', peso: 0.15, c: ['Comportamento e disciplina', 'Relacionamento com colegas e com o público', 'Apresentação pessoal'] },
  ]
};
/* 2.14.3 (102) – Ficha de Avaliação do SIGEDAP (Decreto n.º 55/2009, de 12 de Outubro), anual,
   escala 0–20, para o pessoal técnico e administrativo e outro pessoal, de 2009 até ao SAD.
   Os pesos seguem a Ficha de Avaliação do SIGEDAP em uso no SDEJT (Biblioteca › Avaliação do
   desempenho); confira com a ficha de papel antes de lançar a classificação final. */
R.SAD.sigedap = {
  nome: 'Avaliação de Desempenho do SIGEDAP (Decreto n.º 55/2009)', anual: true,
  grupos: [
    { g: 'I', t: 'Actividades acordadas e resultados (Plano Individual de Actividades)', peso: 0.50, c: ['Cumprimento das actividades acordadas', 'Qualidade dos resultados', 'Cumprimento dos prazos do plano', 'Responsabilidade no uso dos meios'] },
    { g: 'II', t: 'Competências e capacidades', peso: 0.30, c: ['Competência técnica', 'Capacidade de trabalho em equipa', 'Comunicação', 'Aproveitamento em programas de formação'] },
    { g: 'III', t: 'Comportamentos e atitudes', peso: 0.20, c: ['Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e postura'] },
  ]
};
/* 2.17.0 – as TRÊS fichas reais do SIGEDAP (Decreto n.º 55/2009), transcritas das fichas em uso
   (Biblioteca › 06 SIGEDAP, «Ficha de Avaliação … 23 Jul 09»). Antes havia um só modelo «sigedap»
   com pesos aproximados; cada grupo tem os critérios e o peso impressos na folha:
   Técnico e Administrativo: I 50% · II 25% · III 15% · IV 10%;  Apoio Geral e Técnico: I 60% · II 25% · III 15%;
   Direcção, Chefia e Confiança: I 50% · II 25% · III 15% · IV 10%. Classificação de cada grupo = soma ÷ n.º de critérios × peso. */
R.SAD.sigedapTec = {
  nome: 'SIGEDAP – Pessoal Técnico e Administrativo (Decreto n.º 55/2009)', anual: true, familia: 'sigedap', classe: 'tecnico',
  grupos: [
    { g: 'I', t: 'Resultados e cumprimento das metas', peso: 0.50, c: ['Cumprimento dos objectivos e planos', 'Cumprimento das metas', 'Cumprimento dos prazos', 'Qualidade dos resultados', 'Responsabilidade'] },
    { g: 'II', t: 'Competências e capacidades', peso: 0.25, c: ['Criatividade', 'Inovação', 'Competência técnica', 'Comunicação', 'Capacidade de trabalho em equipa'] },
    { g: 'III', t: 'Formação', peso: 0.15, c: ['Aproveitamento em programas de formação', 'Competências reveladas após a formação'] },
    { g: 'IV', t: 'Comportamentos e atitudes', peso: 0.10, c: ['Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e postura'] },
  ]
};
R.SAD.sigedapApoio = {
  nome: 'SIGEDAP – Pessoal de Apoio Geral e Técnico (Decreto n.º 55/2009)', anual: true, familia: 'sigedap', classe: 'apoio',
  grupos: [
    { g: 'I', t: 'Resultados e cumprimento das metas', peso: 0.60, c: ['Cumprimento dos objectivos e planos', 'Cumprimento das metas', 'Cumprimento dos prazos', 'Qualidade dos resultados', 'Uso e conservação dos meios'] },
    { g: 'II', t: 'Formação', peso: 0.25, c: ['Aproveitamento em programas de formação', 'Competências reveladas após a formação'] },
    { g: 'III', t: 'Comportamentos e atitudes', peso: 0.15, c: ['Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e postura'] },
  ]
};
R.SAD.sigedapChefia = {
  nome: 'SIGEDAP – Pessoal com Função de Direcção, Chefia e Confiança (Decreto n.º 55/2009)', anual: true, familia: 'sigedap', classe: 'direccao',
  grupos: [
    { g: 'I', t: 'Resultados e cumprimento das metas', peso: 0.50, c: ['Cumprimento dos objectivos e planos', 'Cumprimento das metas', 'Cumprimento dos prazos', 'Qualidade dos resultados', 'Responsabilidade'] },
    { g: 'II', t: 'Competências e capacidades', peso: 0.25, c: ['Criatividade', 'Inovação', 'Competência de liderança', 'Competência técnica', 'Competência de gestão', 'Comunicação', 'Capacidade de trabalho em equipa'] },
    { g: 'III', t: 'Formação', peso: 0.15, c: ['Aproveitamento em programas de formação', 'Competências reveladas após a formação'] },
    { g: 'IV', t: 'Comportamentos e atitudes', peso: 0.10, c: ['Pontualidade', 'Assiduidade', 'Disciplina', 'Apresentação e postura'] },
  ]
};
/* Converte as notas lidas numa folha para o modelo certo da carreira: os critérios com o MESMO nome
   (sem acentos nem maiúsculas) passam; os outros ficam vazios para o técnico preencher (nunca 0). */
R.converterPontos = function (deCat, paraCat, pontos) {
  const de = R.SAD[deCat], para = R.SAD[paraCat]; if (!de || !para || !pontos) return { pontos: pontos || {}, passaram: 0, ficaram: 0 };
  const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const porNome = {}; de.grupos.forEach((g, gi) => g.c.forEach((c, ci) => { const v = pontos[gi + '-' + ci]; if (v !== '' && v != null) porNome[norm(c)] = v; }));
  const out = {}; let passaram = 0, ficaram = 0;
  para.grupos.forEach((g, gi) => g.c.forEach((c, ci) => { const v = porNome[norm(c)]; if (v != null) { out[gi + '-' + ci] = v; passaram++; } else ficaram++; }));
  return { pontos: out, passaram, ficaram };
};
R.CURTOS = { 'Conhecimento da matéria ou da função': 'Conhecimento', 'Cumprimento das tarefas e dos prazos': 'Tarefas e prazos', 'Comportamento e disciplina': 'Comportamento', 'Relacionamento com colegas e com o público': 'Relacionamento', 'Cumprimento das actividades acordadas': 'Actividades acordadas', 'Cumprimento dos prazos do plano': 'Prazos do plano', 'Responsabilidade no uso dos meios': 'Uso dos meios', 'Planificação do PEA': 'Planificação', 'Domínio dos conteúdos da sua área de actividade': 'Domínio dos conteúdos', 'Uso de métodos no PEA': 'Métodos', 'Avaliação no PEA': 'Avaliação no PEA', 'Produção, utilização, conservação e actualização de materiais didácticos': 'Materiais didácticos', 'Resultados de aprendizagem dos alunos': 'Resultados dos alunos', 'Organização e participação em actividades co-curriculares': 'Co-curriculares', 'Cumprimento de objectivos, políticas, estratégias e planos': 'Objectivos', 'Cumprimento dos objectivos da unidade orgânica': 'Objectivos', 'Aproveitamento em programas de formação': 'Aproveitamento na formação', 'Competências reveladas após a formação': 'Competências pós-formação', 'Capacidade de trabalho em equipa': 'Trabalho em equipa', 'Apresentação e postura': 'Apresentação', 'Apresentação e compostura': 'Apresentação', 'Uso e conservação dos meios': 'Conservação dos meios', 'Auto-formação profissional': 'Auto-formação', 'Competência de liderança': 'Liderança', 'Competência técnica': 'Competência técnica', 'Competência de gestão': 'Gestão' };
R.emSala = f => R.eDocente(f) && (!f.funcao || /^(professor|docente|tutor|educador)/i.test(f.funcao));
R.CLASSIF = [
  { min: 19, n: 'Excelente', cls: 'verde' }, { min: 17, n: 'Muito Bom', cls: 'verde' }, { min: 14, n: 'Bom', cls: 'azul' },
  { min: 10, n: 'Regular', cls: 'lar' }, { min: 0, n: 'Mau', cls: 'verm' }];
R.classificar = p => { if (p == null || isNaN(p)) return null; const v = Math.round(p * 100) / 100; return R.CLASSIF.find(c => Math.round(v) >= c.min) || R.CLASSIF[4]; };
R.ORDEM_CLASSIF = { 'Excelente': 5, 'Muito Bom': 4, 'Bom': 3, 'Regular': 2, 'Mau': 1 };
R.categoriaSAD = f => {
  if (f.categoriaSAD) return f.categoriaSAD;
  if (f.funcao && R.FUNCOES_CHEFIA.test(f.funcao) && !/^professor/i.test(f.funcao)) return 'direccao';
  if (R.emSala(f)) return 'docente';
  const c = R.carreira(f.carreira); return c ? c.sad : 'tecnico';
};
// Cálculo: pontuação do grupo = média dos critérios × peso; classificação final = soma dos grupos (0–20)
R.calcSAD = function (cat, pontos) {
  const def = R.SAD[cat] || R.SAD.tecnico; let total = 0, completo = true; const grupos = [];
  def.grupos.forEach((g, gi) => {
    const vals = g.c.map((_, ci) => { const v = pontos && pontos[gi + '-' + ci]; return v === '' || v == null ? null : +v; });
    if (vals.some(v => v == null)) completo = false;
    const validos = vals.filter(v => v != null);
    const media = validos.length ? validos.reduce((a, b) => a + b, 0) / validos.length : 0;
    grupos.push({ g: g.g, media, pond: media * g.peso }); total += media * g.peso;
  });
  return { total: Math.round(total * 100) / 100, grupos, completo };
};
R.sugestaoPontualidade = atrasos => atrasos < 6 ? '19–20' : atrasos <= 20 ? '17–18' : atrasos <= 40 ? '14–16' : atrasos <= 60 ? '10–13' : '0–9';
R.sugestaoAssiduidade = faltas => faltas < 10 ? '19–20' : faltas <= 15 ? '17–18' : faltas <= 20 ? '14–16' : faltas <= 30 ? '10–13' : '0–9';

/* Avaliação de potencial – Anexo V do Decreto n.º 36/2025 */
R.potencial = function (f, ref) {
  ref = ref || R.hoje();
  const tAP = R.anosDec(f.dataIngresso || f.vta, ref);
  const tCar = R.anosDec(f.dataCarreira || f.dataIngresso || f.vta, ref);
  const tEsc = R.anosDec(f.dataEscalao || f.dataNivel || f.dataCarreira || f.dataIngresso || f.vta, ref);
  const p = {};
  p.ap = tAP == null ? 0 : tAP <= 5 ? 5 : tAP <= 15 ? 20 : 25;
  p.carreira = tCar == null ? 0 : tCar <= 5 ? 15 : tCar <= 10 ? 35 : 50;
  p.escalao = tEsc == null ? 0 : tEsc <= 4 ? 20 : tEsc <= 8 ? 50 : 80;
  p.hab = { 'Primário': 10, 'Básico': 20, 'Médio': 30, 'Licenciatura': 40, 'Mestrado': 50, 'Doutoramento': 75 }[f.nivelAcademico] || 0;
  const horas = R.horasFormacao(f.id);
  p.horas = horas;
  p.formacao = horas >= 481 ? 100 : horas >= 321 ? 75 : horas >= 161 ? 50 : horas >= 80 ? 25 : 0;
  const ult = R.ultimasAvaliacoes(f.id, 2);
  let cl = null;
  if (ult.length) { const media = ult.reduce((a, b) => a + b.total, 0) / ult.length; cl = R.classificar(media); }
  p.classDesemp = cl ? cl.n : '';
  p.desempenho = !cl ? 0 : (cl.n === 'Excelente' || cl.n === 'Muito Bom') ? 150 : cl.n === 'Bom' ? 70 : cl.n === 'Regular' ? 30 : 0;
  p.total = p.ap + p.carreira + p.escalao + p.hab + p.formacao + p.desempenho;
  p.tAP = tAP; p.tCar = tCar; p.tEsc = tEsc;
  return p;
};
R.horasFormacao = fid => (R.dados.formacoes || []).filter(x => x.funcionarioId === fid && x.concluida !== false).reduce((a, b) => a + (+b.horas || 0), 0);
R.avaliacoesDe = fid => (R.dados.avaliacoes || []).filter(a => a.funcionarioId === fid && a.final != null && a.final !== '').sort((a, b) => b.ano - a.ano);
R.ultimasAvaliacoes = (fid, n) => R.avaliacoesDe(fid).slice(0, n).map(a => ({ ano: a.ano, total: +a.final, cl: R.classificar(+a.final) }));

/* Situação de carreira e elegibilidade (Decreto n.º 36/2025, arts. 10, 11 e 20) */
R.elegibilidade = function (f) {
  const out = { progressao: null, promocao: null, mudanca: null, motivos: [] };
  if (!R.activo(f)) return out;
  const c = R.carreira(f.carreira);
  const nivel = +f.nivelTSU || null, esc = f.escalaoTSU || '';
  const tEsc = R.anosDec(f.dataEscalao || f.dataNivel || f.dataCarreira || f.dataIngresso || f.vta);
  const av = R.ultimasAvaliacoes(f.id, 3);
  const minBom2 = av.length >= 2 && av.slice(0, 2).every(a => R.ORDEM_CLASSIF[a.cl.n] >= 3);
  const minMB3 = av.length >= 3 && av.every(a => R.ORDEM_CLASSIF[a.cl.n] >= 4);
  if (!nivel || !esc) { out.motivos.push('Enquadramento na TSU (nível e escalão) por preencher'); }
  if (nivel && esc && esc !== R.ESC_ULTIMO) {
    const tempoOk = tEsc != null && tEsc >= R.cfg.anosMinEscalao;
    out.progressao = { possivel: tempoOk, tempoOk, avaliacaoOk: minBom2, de: nivel + esc, para: nivel + R.ESCALOES[R.ESCALOES.indexOf(esc) + 1], tEsc };
  }
  if (nivel && esc === R.ESC_ULTIMO && c && nivel < c.max) {
    const tempoOk = tEsc != null && tEsc >= R.cfg.anosMinUltimoEscalao;
    out.promocao = { possivel: tempoOk, tempoOk, avaliacaoOk: minMB3, de: nivel + R.ESC_ULTIMO, para: (nivel + 1) + R.ESC_PRIMEIRO, tEsc };
  }
  if (c && f.nivelAcademico) {
    const ord = R.NIVEIS_ACAD.indexOf(f.nivelAcademico), req = R.NIVEIS_ACAD.indexOf(c.hab);
    if (ord > req && ord >= 3 && !/N1$/.test(c.n) && !/Especialista/.test(c.n)) {
      const alvo = c.docente ? 'Docente N1' : (c.g === 'Educação' ? 'Instrutor e Técnico Pedagógico N1' : 'Técnico Superior N1');
      out.mudanca = { possivel: true, alvo, avaliacaoOk: minBom2 };
    }
  }
  return out;
};
/* 2.14.3 (111) – Situação EFECTIVA: a ficha pode ficar desactualizada (o movimento de cessação foi
   registado mas a ficha não mudou). Para as listas de progressão, promoção, mudança de carreira e
   aposentação conta o ÚLTIMO movimento de cessação/mudança de situação que esteja em condições de
   produzir efeitos (Visado ou Concluído; os propostos, em tramitação, submetidos, indeferidos ou
   anulados não contam). A ficha nunca conta mais do que o último acto registado. */
R.ESTADOS_MOV_COM_EFEITO = ['Visado', 'Concluído'];
R.estadoEfectivo = function (f) {
  const mv = (R.dados.movimentos || []).filter(m => m.funcionarioId === f.id && (R.TIPOS_MOV.find(t => t.t === m.tipo) || {}).efeito && (R.TIPOS_MOV.find(t => t.t === m.tipo) || {}).efeito.situacao)
    .filter(m => !m.estado || R.ESTADOS_MOV_COM_EFEITO.includes(m.estado))
    .sort((a, b) => String(b.dataEfeito || b.data || b.aplicado || '').localeCompare(String(a.dataEfeito || a.data || a.aplicado || '')));
  const ult = mv[0] || null;
  const sitMov = ult ? (R.TIPOS_MOV.find(t => t.t === ult.tipo) || {}).efeito.situacao : null;
  const sitFicha = f.situacao || 'Activo';
  const sit = sitMov || sitFicha;
  // contradiz: a ficha e o último acto com efeitos dizem coisas diferentes (caso para revisão)
  const contradiz = !!sitMov && sitMov !== sitFicha;
  return { sit, sitFicha, sitMov, mov: ult, contradiz };
};
/* 2.14.3 (111) – em actividade de verdade: situação efectiva nas situações activas E nenhum acto de
   cessação (falecido, aposentado, exonerado, demitido, desligado, expulso, abandonou, rescindido)
   em vigor. Falha grave corrigida: um falecido já não aparece como elegível para progressão. */
R.emActivo = function (f) {
  const e = R.estadoEfectivo(f);
  return R.SITUACOES_ACTIVAS.includes(e.sit) && !R.SITUACOES_CESSACAO.includes(e.sit);
};
R.SITUACOES_CESSACAO = ['Falecido', 'Aposentado', 'Exonerado', 'Demitido', 'Desligado', 'Expulso', 'Abandono', 'Contrato rescindido'];
/* 2.14.3 (111) – casos com dados contraditórios para revisão: a ficha diz uma situação e o último
   movimento com efeitos diz outra. Mostram-se à parte, sem serem excluídos sem revisão. */
R.casosContraditorios = function (fs) {
  return (fs || R.dados.funcionarios).map(f => ({ f, e: R.estadoEfectivo(f) })).filter(x => x.e.contradiz)
    .sort((a, b) => String(a.e.mov.dataEfeito || a.e.mov.data || '').localeCompare(String(b.e.mov.dataEfeito || b.e.mov.data || '')));
};
/* activo mantém-se para todo o resto do programa, mas passa a considerar os movimentos de cessação
   (2.14.3, 111): a mesma regra do emActivo, para nenhuma lista usar uma ficha desactualizada. */
R.activo = function (f) { return R.emActivo(f); };
R.idade = f => R.anosEntre(f.dataNasc);
R.dataAposentacao = f => f.dataNasc ? R.somarAnos(f.dataNasc, +R.cfg.idadeAposentacao || 65) : '';
R.tempoServico = f => R.anosDec(R.inicioServico(f));
/* 2.5 – Percurso de provimento e contagem do tempo de serviço.
   Início do serviço: ingresso no Aparelho do Estado; se não houver, o início do contrato, a nomeação ou o visto do TA.
   Os dados existentes não são alterados: os campos novos só acrescentam informação. */
R.inicioServico = f => f.dataIngresso || f.dataContrato || f.dataNomeacaoProvisoria || f.dataNomeacao || f.vta || f.dataPosse || '';
R.percursoProvimento = function (f) {
  const hoje = R.hoje();
  const sai = !R.activo(f) && R.dataSaidaEfectivo ? R.dataSaidaEfectivo(f) : ''; const fim = sai && sai < hoje ? sai : hoje;
  const marcos = [];
  if (f.dataContrato) marcos.push({ d: f.dataContrato, t: 'Contrato' + (f.contratoSemVisto ? ' (sem visto do Tribunal Administrativo)' : '') });
  const prov = f.dataNomeacaoProvisoria || (f.tipoProvimento === 'Quadro Provisório' ? f.dataNomeacao : '');
  if (prov) marcos.push({ d: prov, t: 'Nomeação provisória' + (f.vtaProvisoria ? ' (visto do TA em ' + R.fd(f.vtaProvisoria) + ')' : '') });
  const def = f.dataNomeacaoDefinitiva || (f.tipoProvimento === 'Quadro Definitivo' && f.dataNomeacao && f.dataNomeacao !== prov ? f.dataNomeacao : '');
  if (def) marcos.push({ d: def, t: 'Nomeação definitiva' });
  if (!marcos.length && R.inicioServico(f)) marcos.push({ d: R.inicioServico(f), t: f.tipoProvimento || 'Ingresso no Aparelho do Estado' });
  marcos.sort((a, b) => a.d.localeCompare(b.d));
  return marcos.map((m, i) => { const ate = i + 1 < marcos.length ? marcos[i + 1].d : fim; return Object.assign({}, m, { ate, anos: Math.max(0, R.anosDec(m.d, ate) || 0) }); });
};
/* dias a descontar: campo da ficha + faltas injustificadas e licenças sem vencimento da Assiduidade */
R.diasDescontoServico = function (f) {
  let d = +f.diasDescontar || 0;
  for (const a of (R.dados.ausencias || [])) {
    if (a.funcionarioId !== f.id) continue;
    if (/injustific|sem vencimento/i.test((a.tipo || '') + ' ' + (a.motivo || ''))) d += +a.dias || (a.inicio && a.fim ? Math.round((R.data(a.fim) - R.data(a.inicio)) / 864e5) + 1 : 0);
  }
  return d;
};
/* 2.9 – contagem em ANOS, MESES e DIAS (por esta ordem), pelo calendário: cada período conta-se de data a data;
   na soma, 30 dias fazem 1 mês e 12 meses fazem 1 ano (regra usada nas certidões de contagem de tempo). */
R.normAMD = x => { let a = +x.a || 0, m = +x.m || 0, d = +x.d || 0; m += Math.floor(d / 30); d = d % 30; a += Math.floor(m / 12); m = m % 12; return { a, m, d }; };
R.somaAMD = l => R.normAMD(l.reduce((s, x) => ({ a: s.a + (+x.a || 0), m: s.m + (+x.m || 0), d: s.d + (+x.d || 0) }), { a: 0, m: 0, d: 0 }));
R.diasParaAMD = n => R.normAMD({ a: 0, m: 0, d: Math.max(0, Math.round(n || 0)) });
R.subAMD = (x, dias) => { const t = (x.a * 12 + x.m) * 30 + x.d - Math.max(0, Math.round(dias || 0)); return R.diasParaAMD(Math.max(0, t)); };
/* de a (inclusive) até b (exclusive), datas ISO */
R.difAMD = function (a, b) {
  const d0 = R.data(a), d1 = R.data(b); if (!d0 || !d1 || d1 <= d0) return { a: 0, m: 0, d: 0 };
  let an = d1.getFullYear() - d0.getFullYear(), me = d1.getMonth() - d0.getMonth(), di = d1.getDate() - d0.getDate();
  if (di < 0) { me--; di += new Date(d1.getFullYear(), d1.getMonth(), 0).getDate(); }
  if (me < 0) { an--; me += 12; }
  return R.normAMD({ a: an, m: me, d: di });
};
R.diaSeguinte = iso => { const d = R.data(iso); if (!d) return iso; d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
R.diaAnterior = iso => { const d = R.data(iso); if (!d) return iso; d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
R.contagemTempo = function (f, ate) {
  const ini = R.inicioServico(f); if (!ini) return null;
  const sai = !R.activo(f) && R.dataSaidaEfectivo ? R.dataSaidaEfectivo(f) : ''; const fim = ate || (sai && sai < R.hoje() ? sai : R.hoje());
  const d0 = R.data(ini), d1 = R.data(fim); if (!d0 || !d1 || d1 < d0) return null;
  const totalDias = Math.round((d1 - d0) / 864e5) + 1;
  const desc = R.diasDescontoServico(f);
  const lst = R.percursoProvimento(f).filter(p => p.d <= fim);
  const percurso = lst.map((p, i) => { const ult = i === lst.length - 1; return Object.assign({}, p, { ate: ult ? fim : R.diaAnterior(lst[i + 1].d), amd: R.difAMD(p.d, ult ? R.diaSeguinte(fim) : lst[i + 1].d) }); });
  const total = percurso.length ? R.somaAMD(percurso.map(p => p.amd)) : R.difAMD(ini, R.diaSeguinte(fim));
  const semVisto = f.dataContrato && f.contratoSemVisto ? Math.max(0, Math.round((R.data(f.dataNomeacaoProvisoria || f.dataNomeacao || fim) - R.data(f.dataContrato)) / 864e5)) : 0;
  const semVistoAMD = f.dataContrato && f.contratoSemVisto ? R.difAMD(f.dataContrato, f.dataNomeacaoProvisoria || f.dataNomeacao || R.diaSeguinte(fim)) : { a: 0, m: 0, d: 0 };
  return { inicio: ini, fim, totalDias, desconto: desc, descontoAMD: R.diasParaAMD(desc), efectivoDias: Math.max(0, totalDias - desc), total, efectivo: R.subAMD(total, desc), semVistoDias: semVisto, semVisto: semVistoAMD, percurso };
};
/* «12 anos, 3 meses e 5 dias» – sempre por esta ordem */
R.amdTexto = x => { const p = [x.a ? x.a + (x.a === 1 ? ' ano' : ' anos') : '', x.m ? x.m + (x.m === 1 ? ' mês' : ' meses') : '', x.d ? x.d + (x.d === 1 ? ' dia' : ' dias') : ''].filter(Boolean); return p.length ? (p.length > 1 ? p.slice(0, -1).join(', ') + ' e ' + p[p.length - 1] : p[0]) : '0 dias'; };
R.amdCelulas = x => `<td class="num">${x.a || 0}</td><td class="num">${x.m || 0}</td><td class="num">${x.d || 0}</td>`;
R.nomeUnidade = id => { const u = R.porId('unidades', id); return u ? u.nome : ''; };
R.local = f => R.nomeUnidade(f.unidadeId) || f.localOriginal || '';
R.nivelEsc = f => (f.nivelTSU ? f.nivelTSU + (f.escalaoTSU || '') : '');
R.classeAntiga = f => (f.classe ? f.classe + (f.escalao ? ' / ' + f.escalao : '') : '');
R.faixaEtaria = i => i == null ? 'Sem data' : i < 25 ? '< 25' : i < 30 ? '25–29' : i < 35 ? '30–34' : i < 40 ? '35–39' : i < 45 ? '40–44' : i < 50 ? '45–49' : i < 55 ? '50–54' : i < 60 ? '55–59' : i < 65 ? '60–64' : '≥ 65';
R.FAIXAS = ['< 25', '25–29', '30–34', '35–39', '40–44', '45–49', '50–54', '55–59', '60–64', '≥ 65', 'Sem data'];
R.nivelHab = f => { const n = f.nivelAcademico; return ['Licenciatura', 'Mestrado', 'Doutoramento'].includes(n) ? 'Superior' : n === 'Médio' ? 'Médio' : n === 'Básico' ? 'Básico' : n === 'Primário' ? 'Elementar' : 'Não indicado'; };
R.eQuadro = f => /^Quadro/.test(f.tipoProvimento || '');
R.salario = (nivel, esc) => { const t = R.cfg.tabelaSalarial || {}; return t[nivel] && +t[nivel][esc] || 0; };

/* Documentos do processo individual (POEMA, Sessão 5) */
R.DOCS_PROCESSO = [
  ['Subprocesso (documentos pessoais)', ['Bilhete de Identidade (cópia autenticada)', 'Cartão de NUIT', 'Certidão de nascimento', 'Certificado de habilitações literárias', 'Certificado de habilitações profissionais', 'Atestado médico', 'Registo criminal', 'Fotografias tipo passe', 'Comprovativo de NIB / conta bancária', 'Declaração de agregado familiar']],
  ['Processo individual', ['Proposta de nomeação e colocação', 'Título de provimento / despacho de nomeação', 'Visto do Tribunal Administrativo', 'Certidão de auto de posse / termo de início de funções', 'Despacho de nomeação definitiva', 'Despachos de progressão', 'Despachos de promoção', 'Despachos de mudança de carreira', 'Despachos de comissão de serviço', 'Fichas de avaliação do desempenho', 'Certificados de formação contínua', 'Guias de transferência / colocação', 'Mapas de férias e licenças', 'Processos disciplinares / louvores']],
];

/* Calendário do SAD (Decreto n.º 69/2026) e outros prazos anuais */
R.prazosAnuais = function (ano) {
  return [
    { d: ano + '-01-15', t: 'Fim da avaliação intermédia do II semestre (SAD, art. 13)', tipo: 'SAD' },
    { d: ano + '-02-28', t: 'Classificação final do desempenho do ano anterior (SAD, art. 15)', tipo: 'SAD' },
    { d: ano + '-03-31', t: 'Homologação das avaliações do ano anterior (SAD, art. 17)', tipo: 'SAD' },
    { d: ano + '-06-30', t: 'Divulgação dos dados estatísticos anonimizados do SAD (art. 28)', tipo: 'SAD' },
    { d: ano + '-07-15', t: 'Fim da avaliação intermédia do I semestre (SAD, art. 13)', tipo: 'SAD' },
    { d: ano + '-07-31', t: 'Relatório semestral consolidado das avaliações (SAD, art. 19)', tipo: 'SAD' },
    { d: ano + '-12-15', t: 'Fim da elaboração dos Planos Individuais de Actividades (SAD, art. 9)', tipo: 'SAD' },
  ];
};

/* Alertas automáticos (estilo plataformas de RH: aposentação, carreira, contratos, processos) */
R.calcAlertas = function () {
  const out = [];
  const hoje = R.hoje();
  const fs = (R.dados.funcionarios || []).filter(R.activo);
  for (const f of fs) {
    const da = R.dataAposentacao(f);
    if (da) {
      const d = R.diasAte(da);
      if (d <= 0) out.push({ n: 3, ic: '⏰', cls: 'perigo', t: `${f.nome} atingiu o limite de idade (${R.cfg.idadeAposentacao} anos) em ${R.fd(da)}`, f: f.id, cat: 'Aposentação' });
      else if (d <= (+R.cfg.diasAvisoProrrogacao || 90) + 30) out.push({ n: 2, ic: '⏳', cls: 'aviso', t: `${f.nome} atinge ${R.cfg.idadeAposentacao} anos em ${R.fd(da)} (faltam ${d} dias)`, f: f.id, cat: 'Aposentação' });
    }
    if (f.tipoProvimento === 'Contratado' && f.fimContrato) {
      const d = R.diasAte(f.fimContrato);
      if (d != null && d <= 60) out.push({ n: d < 0 ? 3 : 2, ic: '📄', cls: d < 0 ? 'perigo' : 'aviso', t: `Contrato de ${f.nome} ${d < 0 ? 'terminou' : 'termina'} em ${R.fd(f.fimContrato)}`, f: f.id, cat: 'Contratos' });
    }
    if (f.tipoProvimento === 'Quadro Provisório' && (f.dataNomeacao || f.vta)) {
      const anos = R.anosDec(f.dataNomeacao || f.vta);
      if (anos >= 2) out.push({ n: 1, ic: '📌', cls: '', t: `${f.nome}: nomeação provisória há ${Math.floor(anos)} anos – verificar conversão em definitiva`, f: f.id, cat: 'Provimento' });
    }
  }
  for (const rq of (R.dados.requisicoes || [])) {
    if (!rq.dataRetorno && rq.dataPrevistaRetorno && R.diasAte(rq.dataPrevistaRetorno) < 0) {
      const f = R.porId('funcionarios', rq.funcionarioId);
      out.push({ n: 2, ic: '🗂️', cls: 'aviso', t: `Processo individual de ${f ? f.nome : '?'} fora do arquivo desde ${R.fd(rq.dataSaida)} (${rq.requisitante})`, f: rq.funcionarioId, cat: 'Arquivo' });
    }
  }
  for (const a of (R.dados.ausencias || [])) {
    if (a.tipo !== 'Férias' && /Licença/.test(a.tipo) && a.fim && a.fim >= hoje && R.diasAte(a.fim) <= 7) {
      const f = R.porId('funcionarios', a.funcionarioId);
      out.push({ n: 1, ic: '🏥', cls: '', t: `${a.tipo} de ${f ? f.nome : '?'} termina em ${R.fd(a.fim)}`, f: a.funcionarioId, cat: 'Assiduidade' });
    }
  }
  const ano = new Date().getFullYear();
  for (const p of R.prazosAnuais(ano).concat(R.prazosAnuais(ano + 1))) {
    const d = R.diasAte(p.d);
    if (d >= 0 && d <= 30) out.push({ n: 1, ic: '📅', cls: d <= 7 ? 'aviso' : '', t: `${p.t} – ${R.fd(p.d)} (${d === 0 ? 'hoje' : 'faltam ' + d + ' dias'})`, rota: '#/avaliacao', cat: 'Prazos' });
  }
  for (const p of (R.dados.processos || [])) {
    if (['Concluído', 'Arquivado'].includes(p.estagio)) continue;
    const ult = (p.historico || []).slice(-1)[0];
    const desde = (ult && ult.data) || p.dataEntrada; const dias = -R.diasAte(desde);
    if (dias > (+R.cfg.diasProcessoParado || 15)) out.push({ n: 2, ic: '📋', cls: 'aviso', t: `Expediente n.º ${p.nOrdem || ''} (${p.especie}) parado em «${p.estagio || 'Recepção'}» há ${dias} dias`, rota: '#/tramitacao', cat: 'Expediente' });
  }
  for (const g of (R.dados.agenda || [])) {
    const d = R.diasAte(g.data);
    if (!g.concluido && d != null && d >= -3 && d <= 14) out.push({ n: d < 0 ? 2 : 1, ic: '🗓️', cls: d < 0 ? 'aviso' : '', t: `${g.titulo} – ${R.fd(g.data)}`, rota: '#/agenda', cat: 'Agenda' });
  }
  return out.sort((a, b) => b.n - a.n);
};

/* Qualidade dos dados (campos essenciais ao e-SIP / e-Folha) */
R.CAMPOS_ESSENCIAIS = [['dataNasc', 'Data de nascimento'], ['sexo', 'Sexo'], ['carreira', 'Carreira'], ['nuit', 'NUIT'], ['bi', 'N.º do BI'], ['cracha', 'N.º de crachá / e-SIP'], ['unidadeId', 'Local de trabalho'], ['dataIngresso', 'Data de ingresso no Estado'], ['nivelTSU', 'Nível salarial (TSU)'], ['escalaoTSU', 'Escalão (TSU)'], ['nivelAcademico', 'Nível académico']];
R.emFalta = f => R.CAMPOS_ESSENCIAIS.filter(([k]) => !f[k]).map(([, l]) => l);

/* 2.13 – mudança de carreira por habilitação (Decreto n.º 36/2025): quem já tem ou vai ter a habilitação exigida
   por uma carreira superior da mesma família (Docente, Instrutor e Técnico Pedagógico, Técnico Superior…) */
R.ORDEM_HAB = ['Primário', 'Básico', 'Médio', 'Licenciatura', 'Mestrado', 'Doutoramento'];
R.familiaCarreira = n => String(n || '').replace(/\s+N\d$/, '');
/* 2.14 – F1: distinguir dois actos diferentes:
   • MUDANÇA DE CARREIRA – na mesma família, por habilitação mais alta (Docente N4 → N3 → N2 → N1; Técnico N… → Técnico Superior…):
     a pessoa começa a carreira nova.
   • CONVERSÃO DE CARREIRA – passagem para outra carreira por causa das funções que de facto exerce (ex.: Docente que trabalha
     como técnico pedagógico → Instrutor e Técnico Pedagógico N3 ou N1, conforme a habilitação), mesmo sem habilitação nova.
   Em ambos entra no escalão inicial do primeiro nível que garanta, pelo menos, o vencimento que já tinha. */
R.mudancasCarreira = function (fs) {
  const ano = new Date().getFullYear(), out = [];
  const rank = h => R.ORDEM_HAB.indexOf(h);
  const posicao = (f, alvo) => { const escAct = f.escalaoTSU || R.ESC_PRIMEIRO, sd = R.salario(f.nivelTSU, escAct); let nivel = alvo.min; while (nivel < alvo.max && sd && R.salario(nivel, R.ESC_PRIMEIRO) < sd) nivel++; const sp = R.salario(nivel, R.ESC_PRIMEIRO); return { sd, sp, dif: sp - sd, novaPos: nivel + R.ESC_PRIMEIRO }; };
  for (const f of fs) {
    const c = R.carreira(f.carreira); if (!c) continue;
    const habAct = rank(f.nivelAcademico); const fim = f.emFormacao && f.grauEmFormacao && f.inicioFormacao ? (+f.inicioFormacao + (+f.duracaoFormacao || (f.grauEmFormacao === 'Licenciatura' ? 4 : f.grauEmFormacao === 'Mestrado' ? 2 : 3))) : 0;
    const habFut = fim ? Math.max(habAct, rank(f.grauEmFormacao)) : habAct;
    const hab = (f.nivelAcademico || 'não indicado') + (fim && habFut > habAct ? ` (${f.grauEmFormacao} em curso)` : '');
    // mudança: mesma família, habilitação acima da exigida pela carreira actual
    const fam = R.CARREIRAS.filter(x => x.g === c.g && R.familiaCarreira(x.n) === R.familiaCarreira(c.n) && x.min > c.min);
    const melhor = h => fam.filter(x => rank(x.hab) <= h && rank(x.hab) > rank(c.hab)).sort((a, b) => b.min - a.min)[0];
    let alvo = melhor(habAct), situacao = 'elegível';
    if (!alvo && habFut > habAct) { alvo = melhor(habFut); situacao = fim <= ano ? 'curso a terminar este ano' : 'prevista em ' + fim; }
    if (alvo) out.push(Object.assign({ id: f.id, nome: f.nome, acto: 'Mudança de carreira', de: f.carreira, pos: (f.nivelTSU || '?') + (f.escalaoTSU || ''), hab, para: alvo.n, situacao, ano: fim || ano }, posicao(f, alvo)));
    // conversão: docente → Instrutor e Técnico Pedagógico (a carreira da função técnico-pedagógica), conforme a habilitação
    if (c.docente) {
      const itp = R.CARREIRAS.filter(x => /^Instrutor e Técnico Pedagógico/.test(x.n));
      const conv = h => itp.filter(x => rank(x.hab) <= h).sort((a, b) => b.min - a.min)[0];
      let a2 = conv(habAct), sit2 = R.emSala && R.emSala(f) ? 'só se exercer funções técnico-pedagógicas' : 'elegível';
      if (habFut > habAct) { const a3 = conv(habFut); if (a3 && (!a2 || a3.min > a2.min)) out.push(Object.assign({ id: f.id, nome: f.nome, acto: 'Conversão de carreira', de: f.carreira, pos: (f.nivelTSU || '?') + (f.escalaoTSU || ''), hab, para: a3.n, situacao: fim <= ano ? 'curso a terminar este ano' : 'prevista em ' + fim, ano: fim || ano }, posicao(f, a3))); }
      if (a2) out.push(Object.assign({ id: f.id, nome: f.nome, acto: 'Conversão de carreira', de: f.carreira, pos: (f.nivelTSU || '?') + (f.escalaoTSU || ''), hab: f.nivelAcademico || 'não indicado', para: a2.n, situacao: sit2, ano }, posicao(f, a2)));
    }
  }
  return out.sort((a, b) => (a.situacao === 'elegível' ? 0 : 1) - (b.situacao === 'elegível' ? 0 : 1) || a.ano - b.ano || String(a.nome).localeCompare(b.nome) || a.acto.localeCompare(b.acto));
};

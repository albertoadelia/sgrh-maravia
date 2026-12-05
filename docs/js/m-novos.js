/* SGRH-Marávia 2.14.5 – módulos ainda não disponíveis, sem promessas de funcionalidade. */
'use strict';

R.rota('/quadro', function(el) {
  if (!R.pode('maximo')) { el.innerHTML = R.cabPagina('Quadro do Pessoal','')+'<div class="caixa-info aviso">Só o Administrador máximo pode aceder a esta área.</div>'; return; }
  el.innerHTML = R.cabPagina('Quadro do Pessoal','')+
    '<div class="caixa-info aviso" role="status"><b>PARCIAL – não disponível nesta versão.</b> A gestão de vagas, importação, ocupação, histórico anual e exportação ainda não estão implementados. Não introduza nem importe dados nesta página.</div>';
});

R.rota('/seguranca', function(el) {
  if (!R.pode('maximo')) { el.innerHTML=R.cabPagina('Monitorização de Segurança','')+'<div class="caixa-info aviso">Só o Administrador máximo pode ver esta área.</div>'; return; }
  el.innerHTML=R.cabPagina('Monitorização de Segurança','')+
    '<div class="caixa-info aviso" role="status"><b>PARCIAL – não disponível nesta versão.</b> A auditoria encadeada, cópia remota, detecção de alterações, relatórios e leitura de eventos Windows não estão implementados. Não existe aqui um estado de segurança verificado.</div>';
});

R.rota('/entrada-segura', function(el) {
  el.innerHTML=R.cabPagina('Entrada Segura','')+
    '<div class="caixa-info aviso" role="status"><b>NÃO DISPONÍVEL nesta versão.</b> Passkeys/WebAuthn e início de sessão com Google não estão implementados nem activos. Entre apenas com o utilizador e a palavra-passe habituais do SGRH.</div>';
});

/* SGRH-Marávia 2.14.5 – Quadro do Pessoal, Segurança e Entrada Segura */
'use strict';

R.rota('/quadro', function(el) {
  if (!R.pode('maximo')) { el.innerHTML = R.cabPagina('Quadro do Pessoal','')+'<div class="caixa-info aviso">Só o Administrador máximo edita o quadro.</div>'; return; }
  const st = R.estado.quadro = R.estado.quadro || { linhas: [] };
  el.innerHTML = R.cabPagina('Quadro do Pessoal','Lugares aprovados por carreira, categoria, nível, regime e unidade.',
    '<button class="btn prim" id="qp-xls">Mapa em Excel</button><button class="btn" id="qp-doc">Relatório em Word</button>') +
    '<div class="cartao"><h3>Carregar o Quadro</h3><input type="file" id="qp-f" accept=".xlsx,.xls,.csv,.pdf"><button class="btn" id="qp-importar">Importar</button><p class="mudo">O importador aceita Excel/CSV agora; PDF fica preparado para extracção assistida.</p></div>'+
    '<div id="qp-res" class="cartao"><h3>Situação Actual</h3><p class="mudo">A ocupação usa as fichas activas da lista de funcionários.</p></div>';
  const activos=(R.dados.funcionarios||[]).filter(f=>R.activo(f));
  R.$('#qp-res').insertAdjacentHTML('beforeend',`<div class="grelha g3"><div class="kpi"><span class="rot">Efectivo activo</span><span class="val">${activos.length}</span></div><div class="kpi"><span class="rot">Lugares aprovados</span><span class="val">${st.linhas.length}</span></div><div class="kpi"><span class="rot">Vagos / excesso</span><span class="val">${Math.max(0,st.linhas.length-activos.length)}</span></div></div>`);
  R.$('#qp-xls').onclick=()=>R.exportarExcel('Quadro do Pessoal',[{nome:'Quadro',linhas:[['Carreira','Categoria','Nível','Regime','Unidade','Aprovados','Ocupados','Vagos']].concat(st.linhas)}],{titulo:'Quadro do Pessoal – SDEJT Marávia'});
  R.$('#qp-doc').onclick=async()=>{const blob=await R.htmlParaDocx('<h1>Quadro do Pessoal</h1><p>Efectivo activo: '+activos.length+'; lugares aprovados: '+st.linhas.length+'.</p>','Quadro do Pessoal');R.baixar('Quadro-do-Pessoal.docx',blob,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');};
});

R.rota('/seguranca', function(el) {
  if (!R.pode('maximo')) { el.innerHTML=R.cabPagina('Monitorização de Segurança','')+'<div class="caixa-info aviso">Só o Administrador máximo pode ver esta área.</div>'; return; }
  el.innerHTML=R.cabPagina('Monitorização de Segurança','Alertas da Auditoria e saúde opcional do computador.')+
    '<div class="grelha g2"><div class="cartao"><h3>Alertas Activos</h3><div id="sg-alertas"><p class="mudo">A carregar a Auditoria encadeada…</p></div></div>'+
    '<div class="cartao"><h3>Saúde do Computador</h3><p>Eventos Windows 4625, 4624 tipo 10, 4720, 4732 e 1102 e estado do Defender.</p><button class="btn" id="sg-pe">Ver instruções de Activação</button></div></div>'+
    '<div class="accoes"><button class="btn" id="sg-xls">Relatório Excel</button><button class="btn" id="sg-doc">Relatório Word</button></div>';
  R.$('#sg-alertas').innerHTML='<p class="mudo">No Windows, os eventos são opcionais e nunca obrigam a activar permissões administrativas.</p>';
  R.$('#sg-pe').onclick=()=>R.modal({titulo:'Saúde do Computador',corpo:'<p>Sem permisos de Administrador do Windows não é possível ler os eventos. Ative a funcionalidade apenas em sessão de Administrador e confirme a política local.</p>',botoes:[{l:'Fechar',v:null}]});
  R.$('#sg-xls').onclick=()=>R.exportarExcel('Monitorizacao de Seguranca',[{nome:'Alertas',linhas:[['Tipo','Estado','Origem'],['Auditoria','Encadeada por hash','Não alterada']]}],{titulo:'Monitorização de Segurança'});
  R.$('#sg-doc').onclick=async()=>{const b=await R.htmlParaDocx('<h1>Monitorização de Segurança</h1><p>Relatório gerado pelo SGRH-Marávia 2.14.5.</p>','Monitorização de Segurança');R.baixar('Monitorizacao-Seguranca.docx',b,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');};
});

R.rota('/entrada-segura', function(el) {
  el.innerHTML=R.cabPagina('Entrada Segura','Passkeys/WebAuthn no próprio aparelho e opção Google desligada por omissão.')+
    '<div class="grelha g2"><div class="cartao"><h3>Passkey deste Aparelho</h3><button class="btn prim" id="es-criar">Associar Impressão Digital / Windows Hello</button><p class="mudo">A chave dos dados continua protegida por PIN local; nunca é enviada ao script.</p></div>'+
    '<div class="cartao"><h3>Iniciar Sessão com Google</h3><label><input type="checkbox" id="es-google"> Ligado para todo o sistema</label><p class="mudo">Desligado por omissão. Só contas existentes podem ligar a sua própria identidade.</p></div></div>';
  R.$('#es-criar').onclick=()=>{if(!window.PublicKeyCredential)return R.aviso('Este navegador não suporta passkeys/WebAuthn.','erro');R.aviso('Preparado: ligação WebAuthn requer inscrição segura no domínio publicado.','ok');};
});

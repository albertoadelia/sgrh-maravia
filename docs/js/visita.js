/* SGRH-Marávia 2.6 – Visita guiada na primeira entrada de cada utilizador (pode ser revista em F1 ou no
   menu do utilizador). Autor: Alberto Adélia Manhice. */
'use strict';
R.PASSOS_VISITA = [
  ['sparkles', 'Bem-vindo ao SGRH-Marávia', 'O sistema de gestão de recursos humanos do SDEJT de Marávia: fichas do pessoal, escolas, documentos, avaliação, relatórios e muito mais, num só programa que funciona mesmo sem Internet.'],
  ['layout-dashboard', 'O menu à esquerda', 'Está organizado por assuntos: Geral (Painel, Funcionários, Escolas), Gestão de Pessoal, Carreira e Desempenho, Planificação e Relatórios, Conhecimento e Administração. Clique no título de um grupo para o abrir ou fechar.'],
  ['search', 'Pesquisa e avisos no topo', 'Escreva o nome, o crachá ou o NUIT para encontrar um funcionário. Os ícones mostram as mensagens, os aniversariantes, a prova de vida do mês e os alertas (o vermelho é urgente).'],
  ['chevron-left', 'Nunca se perca', 'Em cada página aparece o caminho (Grupo › Página › Ficha) e o botão «Voltar». Também pode usar Alt+←.'],
  ['file-text', 'Documentos prontos a assinar', 'Em Documentos e Modelos escolhe o modelo e o funcionário; o texto pode ser editado com régua, letra e margens, e vê a folha antes de guardar em Word ou PDF.'],
  ['bot', 'O assistente', 'No canto inferior direito está o assistente: pergunte como fazer algo no programa ou sobre as regras de RH. Pode anexar uma captura de ecrã. Não escreva dados pessoais.'],
  ['refresh-ccw-dot', 'Os seus dados em todos os computadores', 'Com Internet, o programa sincroniza sozinho. Noutro computador basta entrar com a sua conta. Num computador emprestado, no fim, clique no seu nome › «Desligar este computador».'],
  ['circle-check', 'Pronto!', 'Carregue em F1 em qualquer página para ver a ajuda dessa página. Bom trabalho!']
];
R.visitaGuiada = function () {
  let i = 0;
  return R.modal({ titulo: 'Visita Guiada', largura: 'estreito visita-modal', fecharFora: false,
    corpo: '<div id="vg-corpo"></div>',
    aoAbrir: (m, fechar) => {
      const c = m.querySelector('#vg-corpo');
      const pintar = () => {
        const [ic, t, x] = R.PASSOS_VISITA[i];
        c.innerHTML = `<div class="vg-passo"><span class="vg-ic">${R.ic(ic)}</span><h3>${R.esc(t)}</h3><p>${R.esc(x)}</p>
          <div class="vg-pontos">${R.PASSOS_VISITA.map((_, k) => `<i class="${k === i ? 'activo' : ''}"></i>`).join('')}</div>
          <div class="vg-botoes"><button type="button" class="btn" data-a="saltar">${i === R.PASSOS_VISITA.length - 1 ? '' : 'Saltar'}</button><span style="flex:1"></span>${i ? '<button type="button" class="btn" data-a="ant">Anterior</button>' : ''}<button type="button" class="btn prim" data-a="seg">${i === R.PASSOS_VISITA.length - 1 ? 'Começar a usar' : 'Seguinte'}</button></div></div>`;
        c.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'ant') i--; else if (a === 'seg') { if (i === R.PASSOS_VISITA.length - 1) return fechar(true); i++; } else return fechar(false); pintar(); });
      };
      pintar();
    } });
};
(function () {
  /* 2.7 – depois de entrar, por esta ordem e uma coisa de cada vez: 1) palavra-passe (só se foi definida por outra pessoa);
     2) visita guiada, uma única vez por pessoa (fica registado na conta, vale em qualquer computador); 3) novidades da versão. */
  R.guardarPrefs = async function (p) { try { const r = await R.api('/api/eu/preferencias', { method: 'POST', corpo: p }); if (R.eu) R.eu.prefs = r.prefs; } catch (e) { } };
  R.posEntrada = async function () {
    if (R._posEntrada) return; R._posEntrada = true;
    if (!R.eu) return;
    const emUso = (R.estadoServidor || {}).pastaEmUso;
    if (emUso) await R.modal({ titulo: 'Pasta de Dados em Uso', largura: 'estreito', corpo: `<div class="caixa-info aviso">A pasta de dados parece estar aberta também no computador <b>${R.esc(emUso)}</b>. Trabalhar nos dois ao mesmo tempo na mesma pasta pode estragar os dados. Feche o programa no outro computador ou use a sincronização (cada computador com a sua pasta).</div>` });
    if (R.eu.mudarSenha) await R.mudarSenha(true);
    const prefs = R.eu.prefs || {};
    let local = false; try { local = localStorage.getItem('sgrh-visita-' + (R.eu.utilizador || '')) === '1'; } catch (e) { }
    if (!prefs.visita && !local && !R._vemDePedido) { await R.visitaGuiada(); await R.guardarPrefs({ visita: true }); }
    else if (!prefs.visita && local) R.guardarPrefs({ visita: true });
    if (R.mostrarNovidadesSeNova) await R.mostrarNovidadesSeNova();
  };
  const aj = R.ajudaContextual;
  if (aj) R.ajudaContextual = function () { const p = aj(); setTimeout(() => { const rod = document.querySelector('#modais .fundo-modal:last-child .m-rodape'); if (rod && !rod.querySelector('[data-visita]')) { const b = document.createElement('button'); b.className = 'btn'; b.dataset.visita = '1'; b.innerHTML = R.ic('sparkles', 'p') + ' Visita guiada'; b.onclick = () => { const x = rod.closest('.fundo-modal'); if (x) x.remove(); R.visitaGuiada(); }; rod.insertBefore(b, rod.firstChild); } }, 40); return p; };
})();

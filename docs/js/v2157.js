/* SGRH-Marávia 2.16.0 – Ecrã de entrada novo (pedido: «entrada bonita, sobretudo no telefone, que chame
   a atenção e dê vontade de voltar»). Aplicadas as regras das skills «make-interfaces-feel-better»
   (raios concêntricos, sombras em camadas, escala 0,96 ao carregar, números tabulares, texto
   equilibrado), «web-interface-guidelines» (rótulos, foco visível, aria-live, «…» nos estados de
   espera, respeito por «reduzir movimento») e «emil-design-eng» (movimento com propósito, curto).
   - saudação conforme a hora e a data de hoje;
   - fundo com gradiente suave em movimento lento (parado com «reduzir movimento»);
   - no telefone, um cabeçalho compacto com o emblema, o nome do serviço e a saudação;
   - uma «dica do dia» que muda sozinha (pausa ao passar o dedo/rato), com o que o sistema faz;
   - estado do botão «A entrar…» enquanto espera. */
'use strict';
(function () {
  if (!window.R) return;
  const DICAS = [
    ['sparkles', 'Sabia que…', 'a Elegibilidade mostra todos os activos e o que falta a cada um para progredir?'],
    ['scan-line', 'Digitalize com o telefone', 'fotografe um documento e o SGRH endireita-o, limpa-o e anexa-o ao processo.'],
    ['bell', 'Nada passa o prazo', 'a Agenda avisa aposentações, fim de licenças e provas de vida antes de chegarem.'],
    ['shield-check', 'Os seus dados estão protegidos', 'tudo vai cifrado para a nuvem e cada consulta fica registada.'],
    ['file-text', 'Documentos num minuto', 'declarações, despachos e guias saem com número, código QR e verificação.'],
    ['trending-up', 'Carreiras claras', 'progressões, promoções e mudanças de carreira com a lei citada e o impacto no vencimento.'],
    ['users', 'Portal do Funcionário', 'cada funcionário pode consultar os seus dados com o BI e a data de nascimento.']
  ];
  const saudacao = () => { const h = new Date().getHours(); return h < 5 ? ['moon', 'Boa noite'] : h < 12 ? ['sun', 'Bom dia'] : h < 18 ? ['sun', 'Boa tarde'] : ['moon', 'Boa noite']; };
  const hojeLongo = () => { try { const t = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); } catch (e) { return ''; } };
  const reduzir = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let relogio = null;
  const enfeitar = () => {
    const e = document.getElementById('ecra-entrada'); if (!e || e.classList.contains('oculto')) return;
    const form = e.querySelector('#f-entrar'); if (!form || form.dataset.v216) return;
    form.dataset.v216 = '1'; e.classList.add('entrada-216');
    const inst = (R.estadoServidor && R.estadoServidor.instituicao) || (R.cfg && R.cfg.instituicao) || {};
    const nomeServ = inst.servico || inst.nome || 'SDEJT de Marávia';
    const [ic, sd] = saudacao();
    // cabeçalho (sobretudo telefone)
    const cab = document.createElement('div'); cab.className = 'ent-cab';
    cab.innerHTML = `<img src="icone-512.png" alt="" width="56" height="56"><div><b>SGRH·Marávia</b><small>${R.esc(nomeServ)}</small></div>`;
    form.parentElement.insertBefore(cab, form);
    // saudação no cartão
    const h2 = form.querySelector('h2'); if (h2) { h2.innerHTML = `${R.ic(ic, 'p')} ${sd}`; h2.classList.add('ent-saud'); }
    const sub = h2 && h2.nextElementSibling; if (sub && sub.tagName === 'P') sub.innerHTML = `<span class="ent-data">${R.esc(hojeLongo())}</span><br>Entre com o seu utilizador e a palavra-passe.`;
    // rótulos acessíveis e estado de espera
    const u = form.querySelector('#e-u'), s = form.querySelector('#e-s');
    if (u) { u.setAttribute('name', 'utilizador'); u.setAttribute('placeholder', 'ex.: jmacuacua…'); const l = u.closest('.campo').querySelector('label'); if (l) l.setAttribute('for', 'e-u'); }
    if (s) { s.setAttribute('name', 'senha'); const l = s.closest('.campo').querySelector('label'); if (l) l.setAttribute('for', 'e-s');
      // mostrar/esconder a palavra-passe
      const olho = document.createElement('button'); olho.type = 'button'; olho.className = 'ent-olho'; olho.setAttribute('aria-label', 'Mostrar a palavra-passe'); olho.innerHTML = R.ic('eye', 'p');
      s.parentElement.classList.add('ent-com-olho'); s.insertAdjacentElement('afterend', olho);
      olho.onclick = () => { const v = s.type === 'password'; s.type = v ? 'text' : 'password'; olho.setAttribute('aria-label', v ? 'Esconder a palavra-passe' : 'Mostrar a palavra-passe'); olho.innerHTML = R.ic(v ? 'eye-off' : 'eye', 'p'); R.iconizar && R.iconizar(olho); s.focus(); };
      // Caps Lock
      const caps = document.createElement('small'); caps.className = 'ent-caps'; caps.setAttribute('aria-live', 'polite'); s.closest('.campo').appendChild(caps);
      s.addEventListener('keyup', ev => { caps.textContent = ev.getModifierState && ev.getModifierState('CapsLock') ? 'Atenção: as maiúsculas (Caps Lock) estão ligadas.' : ''; });
    }
    const btn = form.querySelector('button.prim');
    if (btn) { btn.classList.add('ent-botao'); form.addEventListener('submit', () => { btn.dataset.txt = btn.dataset.txt || btn.innerHTML; btn.innerHTML = `${R.ic('loader', 'p roda')} A entrar…`; R.iconizar && R.iconizar(btn); setTimeout(() => { if (document.body.contains(btn) && btn.dataset.txt) btn.innerHTML = btn.dataset.txt; R.iconizar && R.iconizar(btn); }, 6000); }); }
    // dica do dia
    const dica = document.createElement('div'); dica.className = 'ent-dica'; dica.setAttribute('aria-live', 'polite');
    let i = (new Date().getDate()) % DICAS.length;
    const pintar = () => { const [ico, t, d] = DICAS[i]; dica.innerHTML = `<span class="ent-dica-ic">${R.ic(ico, 'p')}</span><span><b>${t}</b> ${d}</span>`; R.iconizar && R.iconizar(dica); dica.classList.remove('ent-dica-entra'); void dica.offsetWidth; if (!reduzir()) dica.classList.add('ent-dica-entra'); };
    pintar(); form.parentElement.appendChild(dica);
    clearInterval(relogio); let pausa = false;
    dica.addEventListener('pointerenter', () => pausa = true); dica.addEventListener('pointerleave', () => pausa = false);
    relogio = setInterval(() => { if (!document.body.contains(dica)) return clearInterval(relogio); if (pausa || document.hidden) return; i = (i + 1) % DICAS.length; pintar(); }, 7000);
    R.iconizar && R.iconizar(e);
  };
  new MutationObserver(() => enfeitar()).observe(document.documentElement, { childList: true, subtree: true });
})();

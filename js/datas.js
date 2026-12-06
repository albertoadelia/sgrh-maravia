/* SGRH-Marávia 2.6 – Campos de data sempre em dd/mm/aaaa, com calendário próprio (dia, mês e ano por esta
   ordem, escolha rápida do mês e do ano). Os campos continuam a devolver a data em AAAA-MM-DD ao programa,
   por isso nada mais muda. Autor: Alberto Adélia Manhice. */
'use strict';
(function () {
  const D = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const pad = n => String(n).padStart(2, '0');
  const paraPT = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  const valida = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d; };
  const paraISO = pt => {
    const s = String(pt || '').trim(); if (!s) return '';
    let m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/.exec(s);
    if (m) { let a = +m[3]; if (a < 100) a += a > 50 ? 1900 : 2000; const mes = +m[2], d = +m[1]; return valida(a, mes, d) ? `${a}-${pad(mes)}-${pad(d)}` : ''; }
    m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m && valida(+m[1], +m[2], +m[3]) ? s : '';
  };
  R.dataPT = paraPT; R.dataISO = paraISO;
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  let cal = null, alvo = null;
  const fechar = () => { if (cal) { cal.remove(); cal = null; alvo = null; } };
  const abrir = inp => {
    fechar(); alvo = inp;
    const iso = inp.value || R.hoje(); let ano = +iso.slice(0, 4), mes = +iso.slice(5, 7) - 1;
    const min = inp.getAttribute('min') || '', max = inp.getAttribute('max') || '';
    cal = document.createElement('div'); cal.className = 'cal-sgrh'; cal.setAttribute('role', 'dialog');
    const anoAct = new Date().getFullYear();
    const desenhar = () => {
      const primeiro = new Date(ano, mes, 1), inicio = (primeiro.getDay() + 6) % 7, dias = new Date(ano, mes + 1, 0).getDate();
      const sel = inp.value, hoje = R.hoje();
      let anos = ''; for (let a = Math.min(ano, 1930); a <= Math.max(ano, anoAct + 15); a++) anos += `<option value="${a}" ${a === ano ? 'selected' : ''}>${a}</option>`;
      let cels = ''; for (let i = 0; i < inicio; i++) cels += '<span></span>';
      for (let d = 1; d <= dias; d++) { const v = `${ano}-${pad(mes + 1)}-${pad(d)}`; const fora = (min && v < min) || (max && v > max); cels += `<button type="button" data-d="${v}" class="${v === sel ? 'sel' : ''} ${v === hoje ? 'hoje' : ''}" ${fora ? 'disabled' : ''}>${d}</button>`; }
      cal.innerHTML = `<div class="cal-cab"><button type="button" data-n="-1" title="Mês anterior">‹</button><select data-m>${MESES.map((n, i) => `<option value="${i}" ${i === mes ? 'selected' : ''}>${n}</option>`).join('')}</select><select data-a>${anos}</select><button type="button" data-n="1" title="Mês seguinte">›</button></div>
        <div class="cal-sem"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div><div class="cal-dias">${cels}</div>
        <div class="cal-rod"><button type="button" data-hoje>Hoje</button><button type="button" data-limpar>Limpar</button></div>`;
    };
    desenhar();
    cal.addEventListener('mousedown', e => e.preventDefault());
    cal.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.n) { mes += +b.dataset.n; if (mes < 0) { mes = 11; ano--; } if (mes > 11) { mes = 0; ano++; } desenhar(); return; }
      let v = null;
      if (b.dataset.d) v = b.dataset.d; else if ('hoje' in b.dataset) v = R.hoje(); else if ('limpar' in b.dataset) v = '';
      if (v === null) return;
      inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); fechar();
    });
    cal.addEventListener('change', e => { if (e.target.dataset.m != null) mes = +e.target.value; if (e.target.dataset.a != null) ano = +e.target.value; desenhar(); });
    document.body.appendChild(cal);
    const r = inp.getBoundingClientRect(); const h = 300;
    cal.style.left = Math.min(window.innerWidth - 280, Math.max(6, r.left)) + 'px';
    cal.style.top = (r.bottom + h > window.innerHeight ? Math.max(6, r.top - h - 4) : r.bottom + 4) + 'px';
  };
  const melhorar = inp => {
    if (inp.dataset.dataSgrh) return;
    inp.dataset.dataSgrh = '1';
    const iso = D.get.call(inp);
    inp.type = 'text';
    inp.setAttribute('placeholder', 'dd/mm/aaaa'); inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('autocomplete', 'off'); inp.maxLength = 10;
    inp.classList.add('campo-data');
    Object.defineProperty(inp, 'value', { configurable: true, get() { return paraISO(D.get.call(this)); }, set(v) { D.set.call(this, paraPT(v) || (paraISO(v) ? paraPT(paraISO(v)) : '')); } });
    D.set.call(inp, paraPT(iso));
    inp.addEventListener('input', e => {
      if (e.inputType && e.inputType.startsWith('delete')) return;
      let s = D.get.call(inp).replace(/[^\d]/g, '').slice(0, 8);
      if (s.length >= 5) s = s.slice(0, 2) + '/' + s.slice(2, 4) + '/' + s.slice(4); else if (s.length >= 3) s = s.slice(0, 2) + '/' + s.slice(2);
      if (s !== D.get.call(inp)) D.set.call(inp, s);
    });
    inp.addEventListener('blur', () => { const t = D.get.call(inp).trim(); inp.classList.toggle('invalido', !!t && !paraISO(t)); if (paraISO(t)) D.set.call(inp, paraPT(paraISO(t))); setTimeout(() => { if (alvo === inp && document.activeElement !== inp) fechar(); }, 150); });
    inp.addEventListener('focus', () => abrir(inp));
    inp.addEventListener('click', () => { if (alvo !== inp) abrir(inp); });
    inp.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Tab') fechar(); });
  };
  R.melhorarDatas = raiz => (raiz || document).querySelectorAll('input[type="date"]').forEach(melhorar);
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches && n.matches('input[type="date"]')) melhorar(n); else if (n.querySelectorAll) n.querySelectorAll('input[type="date"]').forEach(melhorar); } }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('mousedown', e => { if (cal && !cal.contains(e.target) && e.target !== alvo) fechar(); });
  window.addEventListener('scroll', () => fechar(), true);
  document.addEventListener('DOMContentLoaded', () => R.melhorarDatas());
})();

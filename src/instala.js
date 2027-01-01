'use strict';
// A instalação em tela: o anel enche com os arquivos de verdade; no fim, a peça vira um "certo".
window.Instala = (function () {
  const NS = 'http://www.w3.org/2000/svg', calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const CHEIO = 800;      // ms do anel inteiro: sem isso, instalar de perto nem aparece
  let d, anel, alvo = 0, p = 0, antes = 0, quadro = 0, chegou = null;

  function novo(pai, tag, classe, texto) { const x = document.createElement(tag); if (classe) x.className = classe; if (texto) x.textContent = Idioma.t(texto); pai.append(x); return x; }
  function traco(svg, tag, classe, dados) { const x = document.createElementNS(NS, tag); x.setAttribute('class', classe); x.setAttribute('pathLength', '1'); for (const k in dados) x.setAttribute(k, dados[k]); svg.append(x); return x; }
  function montar() {
    d = document.createElement('dialog'); d.id = 'instala';
    const s = novo(d, 'div', 'selo'), svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('aria-hidden', 'true');
    traco(svg, 'circle', 'onda', { cx: 60, cy: 60, r: 52 }); traco(svg, 'circle', 'trilho', { cx: 60, cy: 60, r: 52 });
    anel = traco(svg, 'circle', 'anel', { cx: 60, cy: 60, r: 52, transform: 'rotate(-90 60 60)' });
    traco(svg, 'path', 'certo', { d: 'M40 61.5 54 75.5 81 46.5' });
    s.append(svg, Icones.icone('peca'));
    const t = novo(d, 'div', 'fala'); t.setAttribute('role', 'status'); novo(t, 'h2'); novo(t, 'p');
    const b = novo(d, 'button', 'menor forte'); b.type = 'button'; b.onclick = () => d.close();
    // No meio da instalação, Esc não esconde o que está acontecendo.
    d.addEventListener('cancel', (v) => { if (!d.classList.contains('pronto')) v.preventDefault(); });
    document.body.append(d);
  }
  function fala(titulo, texto) { d.querySelector('h2').textContent = Idioma.t(titulo); d.querySelector('p').textContent = Idioma.t(texto); }
  function pinta() { anel.style.strokeDashoffset = 1 - p; }
  function anda(agora) {
    p = calmo.matches ? alvo : Math.min(alvo, p + (agora - antes) / CHEIO); antes = agora; pinta();
    if (p >= 1 && chegou) chegou();
    quadro = requestAnimationFrame(anda);
  }
  function para() { cancelAnimationFrame(quadro); quadro = 0; }

  return {
    comeca(titulo, texto) {
      if (!d) montar();
      d.querySelector('button').textContent = Idioma.t('Concluir');
      para(); d.className = ''; p = alvo = 0; pinta(); fala(titulo, texto);
      if (!d.open) d.showModal();
      antes = performance.now(); quadro = requestAnimationFrame(anda);
    },
    andamento(feito, total) { if (total) alvo = Math.max(alvo, Math.min(1, feito / total)); },
    fecha() { para(); if (d && d.open) d.close(); },
    // Com `some`, fecha sozinha. Janela minimizada não anima: o prazo garante que o fim chega.
    async termina(titulo, texto, some) {
      alvo = 1;
      await new Promise((f) => { chegou = f; setTimeout(f, CHEIO + 200); });
      chegou = null; para(); p = 1; pinta(); fala(titulo, texto);
      d.classList.add('pronto'); d.querySelector('button').focus({ focusVisible: false });
      if (some) { const eu = setTimeout(() => d.close(), 2600); d.addEventListener('close', () => clearTimeout(eu), { once: true }); }
    }
  };
})();

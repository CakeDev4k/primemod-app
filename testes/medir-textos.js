// Na prévia: desenha cada cena em cada idioma e aponta o texto que sai da tela ou da caixa que o português respeita.
window.medirTextos = () => {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), r = new Map(), era = Idioma.qual();
  s.setAttribute('viewBox', '0 0 640 360'); s.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;visibility:hidden'; document.body.append(s);
  const olha = (id, t, com, l) => {
    Idioma.usar(l); s.innerHTML = Demo.quadro(id, t, com);
    return [...s.querySelectorAll('text')].map((x) => {
      const b = x.getBoundingClientRect(), caixas = []; for (let a = x.previousElementSibling, i = 0; a && i < 3; a = a.previousElementSibling, i++) if (a.tagName === 'rect') caixas.push(a.getBoundingClientRect());
      const c = caixas.filter((q) => b.left >= q.left - 1 && b.left < q.right && b.top + 3 >= q.top && b.bottom - 3 <= q.bottom).sort((p, q) => p.width - q.width)[0];
      return { x: x.textContent, fora: Math.max(b.right - 640, -b.left), caixa: c ? b.right - c.right : -9 };
    });
  };
  for (const id of Object.keys(Demo.MODS)) for (const com of [0, 1]) for (let t = .3; t < Demo.MODS[id].dura[com]; t += .7) {
    const pt = olha(id, t, com, 'pt');
    for (const [l] of Idioma.LINGUAS.slice(1)) olha(id, t, com, l).forEach((v, i) => {
      const p = pt[i]; if (!p || v.x === p.x) return;
      for (const k of ['fora', 'caixa']) if (v[k] > 1 && p[k] <= 1) { const c = [id, l, k, v.x].join(' | '); r.set(c, Math.max(r.get(c) || 0, Math.round(v[k]))); }
    });
  }
  s.remove(); Idioma.usar(era); return [...r].map(([k, v]) => k + ' | ' + v);
};

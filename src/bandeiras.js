// As bandeiras da escolha de idioma, desenhadas aqui: o Windows não traz as dele. Grade de 30 x 20.
'use strict';
(function (raiz) {
  const r = (x, y, w, h, c) => `<path fill="${c}" d="M${x} ${y}h${w}v${h}h${-w}z"/>`, pe = (a, b, c) => r(0, 0, 10, 20, a) + r(10, 0, 10, 20, b) + r(20, 0, 10, 20, c), deitada = (a, b, c) => r(0, 0, 30, 6.67, a) + r(0, 6.67, 30, 6.67, b) + r(0, 13.33, 30, 6.67, c);
  const estrela = (x, y, k, c, g = 0) => { let d = ''; for (let i = 0; i < 10; i++) { const a = (i * 36 - 90 + g) * Math.PI / 180, q = i % 2 ? k * .382 : k; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); } return `<path fill="${c}" d="${d}z"/>`; };
  // Um dos quatro grupos de traços da Coreia: 1 é traço inteiro, 0 é partido.
  const tracos = (x, y, g, l) => `<g transform="translate(${x} ${y}) rotate(${g})">` + l.map((v, i) => { const h = i * 1.25 - 1.7; return v ? r(-2.1, h, 4.2, .85, '#111') : r(-2.1, h, 1.85, .85, '#111') + r(.25, h, 1.85, .85, '#111'); }).join('') + '</g>';
  const B = {
    pt: r(0, 0, 30, 20, '#009b3a') + '<path fill="#fedf00" d="M15 2.200 27.400 10 15 17.800 2.600 10z"/><circle cx="15" cy="10" r="4.500" fill="#002776"/><path fill="none" stroke="#fff" stroke-width=".9" d="M10.700 9.100a10.500 10.500 0 0 1 8.500 2.500"/>',
    en: [...Array(13)].map((_, i) => r(0, i * 20 / 13, 30, 20 / 13 + .02, i % 2 ? '#fff' : '#b22234')).join('') + r(0, 0, 13, 10.77, '#3c3b6e') + [0, 1, 2, 3, 4].flatMap((y) => [...Array(y % 2 ? 4 : 5)].map((_, x) => `<circle cx="${1.7 + x * 2.4 + (y % 2) * 1.2}" cy="${1.6 + y * 1.9}" r=".6" fill="#fff"/>`)).join(''),
    es: r(0, 0, 30, 20, '#aa151b') + r(0, 5, 30, 10, '#f1bf00') + '<path fill="#aa151b" d="M7 7.600h4.200v3.500a2.100 2.100 0 0 1-4.200 0z"/><path fill="#f1bf00" d="M8.700 8.400h.8v3.900h-.8z"/><path fill="#aa151b" d="M7.300 6.900 7 5.900l1.200.5.900-.8.900.8 1.200-.5-.3 1z"/>',
    fr: pe('#0055a4', '#fff', '#ef4135'), de: deitada('#111', '#dd0000', '#ffce00'), it: pe('#009246', '#fff', '#ce2b37'),
    ja: r(0, 0, 30, 20, '#fff') + '<circle cx="15" cy="10" r="6" fill="#bc002d"/>',
    ko: r(0, 0, 30, 20, '#fff') + '<g transform="rotate(33.700 15 10)"><path fill="#cd2e3a" d="M10 10a5 5 0 0 1 10 0z"/><path fill="#0047a0" d="M10 10a5 5 0 0 0 10 0z"/><circle cx="12.500" cy="10" r="2.500" fill="#cd2e3a"/><circle cx="17.500" cy="10" r="2.500" fill="#0047a0"/></g>'
      + tracos(6.4, 4.3, -56.3, [1, 1, 1]) + tracos(23.6, 15.7, -56.3, [0, 0, 0]) + tracos(23.6, 4.3, 56.3, [0, 1, 0]) + tracos(6.4, 15.7, 56.3, [1, 0, 1]),
    ru: deitada('#fff', '#0039a6', '#d52b1e'),
    zh: r(0, 0, 30, 20, '#de2910') + estrela(5, 5, 3, '#ffde00') + [[10, 2, 20], [12, 4, 45], [12, 7, 0], [10, 9, 20]].map(([x, y, g]) => estrela(x, y, 1, '#ffde00', g)).join(''),
  };
  function bandeira(l) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 30 20'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'bandeira'); s.innerHTML = B[l] || '';
    return s;
  }
  raiz.Bandeiras = { bandeira, tem: (l) => l in B };
})(window);

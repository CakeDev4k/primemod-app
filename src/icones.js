// Os ícones do painel, desenhados aqui: traços numa grade de 24, na cor do texto.
'use strict';
(function (raiz) {
  const TRACOS = {
    paleta: ['M12 3a9 9 0 1 0 0 18c1.400 0 2-1 2-2 0-1.600-1.200-1.700-1.200-3 0-1 .8-1.700 1.900-1.700H17a4 4 0 0 0 4-4C21 6 17 3 12 3z', 'M7.500 12.500h.01', 'M9 8h.01', 'M14 7.500h.01'],
    curva: ['M4 19C12.500 19 11.500 5 20 5', 'M4 19h6.500', 'M20 5h-6.500', 'M12.200 19h.01', 'M11.800 5h.01'],
    onda: ['M3 8c4.500-5 6.500 5 10 1.500 2.500-2.500 5-2 8-1', 'M3 16c4.500-5 6.500 5 10 1.500 2.500-2.500 5-2 8-1'],
    raio: ['M13 3 5 13.500h6L10.500 21 19 10.500h-6z'],
    mouse: ['M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6z', 'M12 7v4'],
    tocar: ['M8 5v14l11-7z'],
    memoria: ['M7 7h10v10H7z', 'M10.500 10.500h3v3h-3z', 'M9.500 3.500V7', 'M14.500 3.500V7', 'M9.500 17v3.500', 'M14.500 17v3.500', 'M3.500 9.500H7', 'M3.500 14.500H7', 'M17 9.500h3.500', 'M17 14.500h3.500'],
    faixas: ['M4 6h8', 'M4 12h5', 'M4 18h7', 'M13.500 10.500l2.700 9 1.800-3.700 3.500-1.800z'],
    corte: ['M3.500 5H14v5.500H3.500z', 'M17 5h3.500v5.500H17z', 'M3.500 13.500H8V19H3.500z', 'M11 13.500h9.500V19H11z'],
    aninhar: ['M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8', 'M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8', 'M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16', 'M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16', 'M8 8.500h8v7H8z'],
    'desfazer-nest': ['M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8', 'M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8', 'M4 11.500h9v3.500H4z', 'M11 17.500h9V21h-9z', 'M12 8v-4', 'M9.800 6 12 3.800 14.200 6'],
    duplicar: ['M9 9h11v11H9z', 'M5.500 15H4V4h11v1.500', 'M14.500 12v5', 'M12 14.500h5'],
    elo: ['M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1', 'M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1'],
    camera: ['M4 7.500h10.500v9H4z', 'M14.500 11l5.500-3v8l-5.500-3'],
    peca: ['M4 8h4.500a2.500 2.500 0 1 1 5 0H18v4.500a2.500 2.500 0 1 1 0 5V20H4z'],
    ferramentas: ['M4 4h16v16H4z', 'M12 8.500v7', 'M8.500 12h7', 'M4 4h.01', 'M20 4h.01', 'M4 20h.01', 'M20 20h.01'],
    alinhar: ['M4 3.500v17', 'M7.500 6.500H20v4H7.500z', 'M7.500 13.500H15v4H7.500z'],
    colar: ['M8.500 5H5.500v15.500h13V5h-3', 'M8.500 3.500h7v3.500h-7z', 'M12 10.500v6', 'M9.500 14l2.500 2.500 2.500-2.500'],
    inserir: ['M6.500 7H3v10h3.500', 'M17.500 7H21v10h-3.500', 'M12 8.500v7', 'M8.500 12h7'],
    menu: ['M5 3.500h14v17H5z', 'M8.500 8h.01', 'M12 8h4', 'M8.500 12h.01', 'M12 12h4', 'M8.500 16h.01', 'M12 16h4'],
    lapis: ['M4 20l1-4.500L16 4.500 19.500 8 8.500 19z', 'M13.500 7l3.500 3.500'],
    medidor: ['M4.500 18a9 9 0 1 1 15 0', 'M12 14l4-5'],
    voltar: ['M14.500 5.500 8 12l6.500 6.500'],
    abre: ['M9.500 5.500 16 12l-6.500 6.500'],
    janela: ['M13 4h7v7', 'M20 4l-9 9', 'M18 14.500V20H4V6h5.500'],
    aviso: ['M12 4 2.800 20h18.400z', 'M12 10v4.500', 'M12 17.300h.01'],
    desfazer: ['M4 5v5h5', 'M4.500 10a8 8 0 1 1-.5 4'],
    copiar: ['M9 9h11v11H9z', 'M5.500 15H4V4h11v1.500'],
    colar: ['M9 5H5.500v15.500h13V5H15', 'M9 3.500h6v3.500H9z'],
    bandeira: ['M6 21V4', 'M6 4.500h12.500l-3 4 3 4H6z'],
    comparar: ['M4 5h16v14H4z', 'M12 3v18', 'M15 9.500l2 2.500-2 2.500', 'M9 9.500 7 12l2 2.500'],
    coracao: ['M12 20C5.500 15.500 3.500 12.200 3.500 9A4.500 4.500 0 0 1 12 7.200 4.500 4.500 0 0 1 20.500 9c0 3.200-2 6.500-8.500 11z'],
    limpar: ['M7 7l10 10', 'M17 7 7 17'],
    etiqueta: ['M4 4h7.500L20 12.500 12.500 20 4 11.500z', 'M8.200 8.200h.01'],
    linhas: ['M4 5h5v5H4z', 'M12.500 7.500H20', 'M4 14h5v5H4z', 'M12.500 16.500H20'],
    familia: ['M9 4h6v5H9z', 'M4 15h6v5H4z', 'M14 15h6v5h-6z', 'M12 9v3', 'M7 15v-3h10v3'],
    expressao: ['M8.500 4C6.300 4 5.500 5 5.500 7v2.500c0 1.500-.8 2.500-2.200 2.500 1.400 0 2.200 1 2.200 2.500V17c0 2 .8 3 3 3', 'M15.500 4c2.200 0 3 1 3 3v2.500c0 1.500.8 2.500 2.200 2.500-1.400 0-2.200 1-2.200 2.500V17c0 2-.8 3-3 3', 'M9.500 10.300h5', 'M9.500 13.700h5'],
    alfinete: ['M9 4h6l-.8 5.500 3.300 4h-11l3.300-4z', 'M12 13.500V20.500'],
    miniatura: ['M4 4h16v12h-5.500L12 19.500 9.500 16H4z', 'M7.500 12.800l3-3.600 2.400 2.600 1.300-1.300 2.300 2.300'],
    mapa: ['M3.500 8.500h17v7h-17z', 'M9 5.500h6.500v13H9z'],
    nulo: ['M5 8.500V5h3.500', 'M15.500 5H19v3.500', 'M19 15.500V19h-3.500', 'M8.500 19H5v-3.500', 'M12 9v6', 'M9 12h6'],
    lupa: ['M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13z', 'M15.300 15.300l5.200 5.200', 'M8 12.700v-1.900', 'M10.500 12.700V8', 'M13 12.700v-3'],
    procurar: ['M19.500 4.500v5h-5', 'M19 9.500A7.800 7.800 0 1 0 19.800 13'],
  };
  const GRUPOS = [['aparencia', 'Aparência', 'paleta'], ['edicao', 'Edição', 'lapis'], ['desempenho', 'Desempenho', 'medidor'], ['outros', 'Outros', 'peca']];
  // O que cada mod declara em mod.json; sem declarar, vai para Outros.
  const doMod = (m) => ({ icone: m.icone || 'peca', grupo: m.grupo || 'outros' });
  function icone(nome, classe) {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'svg' + (classe ? ' ' + classe : ''));
    // O quadradinho do Premiere, que entra no lugar da palavra. Ele tem cor própria: não segue a do texto.
    if (nome === 'premiere') {
      const r = document.createElementNS(ns, 'rect'), l = document.createElementNS(ns, 'text');
      for (const [k, v] of [['x', 1], ['y', 1], ['width', 22], ['height', 22], ['rx', 5]]) r.setAttribute(k, v);
      l.setAttribute('x', 12); l.setAttribute('y', 16.3); l.setAttribute('text-anchor', 'middle'); l.textContent = 'Pr';
      s.setAttribute('class', s.getAttribute('class') + ' pr'); s.removeAttribute('aria-hidden'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Premiere'); s.append(r, l); return s;
    }
    for (const d of TRACOS[nome] || TRACOS.peca) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.append(p); }
    return s;
  }
  const api = { icone, doMod, GRUPOS, NOMES: Object.keys(TRACOS) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.Icones = api;
})(typeof window !== 'undefined' ? window : globalThis);

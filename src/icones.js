// Os ícones do painel, desenhados aqui: traços numa grade de 24, na cor do texto.
'use strict';
(function (raiz) {
  const TRACOS = {
    paleta: ['M12 3a9 9 0 1 0 0 18c1.400 0 2-1 2-2 0-1.600-1.200-1.700-1.200-3 0-1 .8-1.700 1.900-1.700H17a4 4 0 0 0 4-4C21 6 17 3 12 3z', 'M7.500 12.500h.01', 'M9 8h.01', 'M14 7.500h.01'],
    curva: ['M4 4v16h16', 'M7 16.500c6 0 5-9.500 12-9.500'],
    raio: ['M13 3 5 13.500h6L10.500 21 19 10.500h-6z'],
    memoria: ['M7 7h10v10H7z', 'M10.500 10.500h3v3h-3z', 'M9.500 3.500V7', 'M14.500 3.500V7', 'M9.500 17v3.500', 'M14.500 17v3.500', 'M3.500 9.500H7', 'M3.500 14.500H7', 'M17 9.500h3.500', 'M17 14.500h3.500'],
    faixas: ['M4 6h8', 'M4 12h5', 'M4 18h7', 'M13.500 10.500l2.700 9 1.800-3.700 3.500-1.800z'],
    aninhar: ['M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8', 'M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8', 'M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16', 'M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16', 'M8 8.500h8v7H8z'],
    duplicar: ['M9 9h11v11H9z', 'M5.500 15H4V4h11v1.500', 'M14.500 12v5', 'M12 14.500h5'],
    elo: ['M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1', 'M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1'],
    peca: ['M4 8h4.500a2.500 2.500 0 1 1 5 0H18v4.500a2.500 2.500 0 1 1 0 5V20H4z'],
    lapis: ['M4 20l1-4.500L16 4.500 19.500 8 8.500 19z', 'M13.500 7l3.500 3.500'],
    medidor: ['M4.500 18a9 9 0 1 1 15 0', 'M12 14l4-5'],
    voltar: ['M14.500 5.500 8 12l6.500 6.500'],
    abre: ['M9.500 5.500 16 12l-6.500 6.500'],
    janela: ['M13 4h7v7', 'M20 4l-9 9', 'M18 14.500V20H4V6h5.500'],
    aviso: ['M12 4 2.800 20h18.400z', 'M12 10v4.500', 'M12 17.300h.01'],
    desfazer: ['M4 5v5h5', 'M4.500 10a8 8 0 1 1-.5 4'],
    copiar: ['M9 9h11v11H9z', 'M5.500 15H4V4h11v1.500'],
    colar: ['M9 5H5.500v15.500h13V5H15', 'M9 3.500h6v3.500H9z'],
    limpar: ['M7 7l10 10', 'M17 7 7 17'],
  };
  const GRUPOS = [['aparencia', 'Aparência', 'paleta'], ['edicao', 'Edição', 'lapis'], ['desempenho', 'Desempenho', 'medidor'], ['outros', 'Outros', 'peca']];
  // O que cada mod declara em mod.json; sem declarar, vai para Outros.
  const doMod = (m) => ({ icone: m.icone || 'peca', grupo: m.grupo || 'outros' });
  function icone(nome, classe) {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'svg' + (classe ? ' ' + classe : ''));
    for (const d of TRACOS[nome] || TRACOS.peca) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.append(p); }
    return s;
  }
  const api = { icone, doMod, GRUPOS, NOMES: Object.keys(TRACOS) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.Icones = api;
})(typeof window !== 'undefined' ? window : globalThis);

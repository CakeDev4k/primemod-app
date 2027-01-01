// Os textos nascem em português; aqui viram o idioma escolhido, na hora de ir para a tela.
// O painel usa o idioma escolhido no app. O agente, que fala dentro do Premiere, usa o do Premiere.
// O app tem uma cópia igual em primemod-app/src/idioma.js.
'use strict';
(function (raiz) {
  const LINGUAS = [['pt', 'Português'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['ja', '日本語'], ['ko', '한국어'], ['ru', 'Русский'], ['zh', '简体中文']];
  let atual = 'pt';
  const certos = {}, moldes = {};
  const vistos = new Map();

  // tabela: { en: { 'texto em português': 'em inglês' }, es: ... }. {} vale por qualquer trecho: um nome, um número.
  function por(tabela) {
    for (const l of Object.keys(tabela || {})) { const c = certos[l] = certos[l] || new Map(); for (const k of Object.keys(tabela[l])) c.set(k, tabela[l][k]); delete moldes[l]; }
    vistos.clear();
  }
  const limpa = (s) => s.replace(/[.*+?^$()[\]\\|{}]/g, '\\$&');
  function montar(l) {
    // O molde com mais texto próprio vem antes: "{} de {} ligados" não pode perder para "{} de {}".
    moldes[l] = [...certos[l]].filter(([k]) => k.includes('{}')).sort((a, b) => b[0].length - a[0].length)
      .map(([k, v]) => ({ re: new RegExp('^' + k.split('{}').map(limpa).join('([\\s\\S]+?)') + '$'), v, dele: k.split('{}').slice(0, -1).map((x) => x.endsWith('"')) }));
  }
  const PONTO = { ja: '。', zh: '。' };
  function acha(s, i, fundo) {
    if (!certos[i]) return '';
    if (certos[i].has(s)) return certos[i].get(s);
    if (!moldes[i]) montar(i);
    for (const m of moldes[i]) {
      const r = m.re.exec(s);
      if (!r) continue;
      let n = 0;
      // Entre aspas é nome de clipe, da pessoa: fica como está.
      return m.v.replace(/\{\}/g, () => { const k = n++; return m.dele[k] || fundo > 2 ? r[k + 1] : acha(r[k + 1], i, fundo + 1) || r[k + 1]; });
    }
    // Duas frases emendadas: cada uma por si.
    const p = s.split(/(\. |\n+)/);
    if (p.length > 2 && fundo < 3) { const q = p.map((x) => x === '. ' ? PONTO[i] || x : acha(x, i, fundo + 1) || x).join(''); if (q !== s) return q; }
    if (/[^.]\.$/.test(s)) { const q = acha(s.slice(0, -1), i, fundo + 1); if (q) return q + '.'; }
    return '';
  }
  function t(s, lingua) {
    const l = lingua || atual;
    if (l === 'pt' || typeof s !== 'string' || !s) return s;
    const k = l + s;
    if (vistos.has(k)) return vistos.get(k);
    const r = acha(s, l, 0) || acha(s, 'en', 0) || s;  // o que falta num idioma sai em inglês
    if (vistos.size > 3000) vistos.clear();
    vistos.set(k, r);
    return r;
  }
  const vale = (l) => LINGUAS.some((x) => x[0] === l);
  // "pt_BR" e "es-ES" têm tradução; qualquer outro idioma vai para o inglês.
  const de = (local) => { const l = String(local || '').slice(0, 2).toLowerCase(); return vale(l) ? l : 'en'; };

  const api = { LINGUAS, por, t, de, vale, usar: (l) => { atual = vale(l) ? l : 'pt'; }, qual: () => atual, tem: (s, l) => !!certos[l || 'en'] && certos[l || 'en'].has(s), tudo: (l) => [...(certos[l] || [])] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.Idioma = api;
})(typeof window !== 'undefined' ? window : globalThis);

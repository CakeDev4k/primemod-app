// O que cada mod muda, em desenho: a mesma cena sem ele e com ele.
//
// quadro(id, t, com) devolve o SVG de um instante, sempre igual para o mesmo t. Assim a cena pode ser pausada, repetida
// e testada, e a tela do Premiere é redesenhada, sem captura dela. São ilustrações: nenhum número medido aparece nelas.
'use strict';
(function (raiz) {
  const L = 640, A = 360, VERM = '#dc2626', ROSA = '#ff8a8a';
  const C = { texto: '#ececee' };

  // ------------------------------------------------------------ tempo e traço
  const lim = (v) => Math.max(0, Math.min(1, v)), mix = (a, b, p) => a + (b - a) * p;
  const macio = (p) => { p = lim(p); return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }, solto = (p) => 1 - Math.pow(1 - lim(p), 4);
  const mola = (p) => { p = lim(p); return p === 1 ? 1 : 1 - Math.pow(2, -9 * p) * Math.cos(p * 9); };
  const vai = (t, a, b, f) => (f || macio)((t - a) / (b - a));  // 0 antes de a, 1 depois de b
  const n = (v) => Math.round(v * 100) / 100;
  // Passa pelos pontos [tempo, x, y], parando em cada um.
  function passeio(t, ps) {
    let i = 0; while (i < ps.length - 1 && t >= ps[i + 1][0]) i++;
    const a = ps[i], b = ps[Math.min(i + 1, ps.length - 1)], p = a === b ? 1 : macio((t - a[0]) / (b[0] - a[0]));
    return [mix(a[1], b[1], p), mix(a[2], b[2], p)];
  }
  const ret = (x, y, w, h, cor, r = 0, mais = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}" rx="${r}" fill="${cor}" ${mais}/>`;
  const bola = (x, y, r, cor, mais = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(Math.max(0, r))}" fill="${cor}" ${mais}/>`;
  // A cena nasce em português; o texto vira o idioma escolhido ao ser desenhado (idioma.js).
  const T = (s) => (raiz.Idioma ? raiz.Idioma.t(s) : s);
  // Quantas letras o texto ocupa já traduzido: a de japonês, coreano e chinês vale quase duas.
  const largo = (s) => { let r = 0; for (const c of T(String(s))) r += c >= '\u2e80' ? 1.8 : 1; return r; };
  const txt = (s, x, y, tam = 12, cor = C.texto, peso = 400, mais = '') => `<text x="${n(x)}" y="${n(y)}" font-size="${tam}" fill="${cor}" font-weight="${peso}" ${mais}>${T(s)}</text>`;
  const linha = (d, cor, larg = 1.5, mais = '') => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${larg}" stroke-linecap="round" stroke-linejoin="round" ${mais}/>`;
  const g = (dentro, op = 1, muda = '') => (op <= 0 ? '' : `<g opacity="${n(op)}" ${muda ? `transform="${muda}"` : ''}>${dentro}</g>`);
  const losango = (x, y, r, cor) => `<path d="M${n(x)} ${n(y - r)}L${n(x + r)} ${n(y)}L${n(x)} ${n(y + r)}L${n(x - r)} ${n(y)}Z" fill="${cor}"/>`;
  const meio = 'text-anchor="middle"', fim = 'text-anchor="end"';
  // toques: quando o botão desce. Um anel sai do ponto a cada um.
  function mouse(x, y, t, toques = [], preso = false) {
    let s = '', p = preso;
    for (const q of toques) { const k = (t - q) / .55; if (k > 0 && k < 1) s += bola(x, y, 6 + 20 * solto(k), 'none', `stroke="${ROSA}" stroke-width="2" opacity="${n(1 - k)}"`); if (t > q - .06 && t < q + .14) p = true; }
    if (preso) s += bola(x, y, 13, ROSA, 'opacity=".22"');
    return s + `<path transform="translate(${n(x)} ${n(y)}) scale(${p ? 1.18 : 1.35})" d="M0 0V15.500L3.900 11.900L6.500 17.700L9.200 16.500L6.700 10.900L12 10.700Z" fill="#fff" stroke="#050505" stroke-width="1.300" stroke-linejoin="round"/>`;
  }

  // ------------------------------------------------------------ peças do Premiere
  // Copiadas de telas do 27.0.1 com o cinza de fábrica: cores medidas, mesmos botões e nomes em inglês. O vermelho não é
  // dele: marca só o que o mod acrescenta.
  const PR = { vao: '#000', painel: '#1d1d1d', campo: '#121212', alto: '#3a3a3a', linha: '#303030', tx: '#c4c4c4', fraco: '#8a8a8a', dest: '#3d8ff2', alvo: '#005cc8', janela: '#f3f3f3', letra: '#1a1a1a' };
  const COR = { imagem: '#891d9c', nest: '#2a5507', video: '#4c1a9e', titulo: '#a81345', som: '#2a5507', onda: '#9ecb79' };
  const recorte = (id, x, y, w, h, dentro) => `<clipPath id="demo-${id}"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/></clipPath><g clip-path="url(#demo-${id})">${dentro}</g>`;
  const seta = (x, y, aberta, cor) => linha(aberta ? `M${x - 3.5} ${y - 1.5}l3.500 3.500 3.500-3.500` : `M${x - 1.5} ${y - 3.5}l3.500 3.500-3.500 3.500`, cor, 1.4);
  const fx = (x, y, cor) => txt('fx', x, y, 11, cor, 500, 'font-style="italic" font-family="Georgia, serif"');
  const cad = (x, y, p, preso) => ret(x - 4.5, y - 1, 9, 7.5, p.tx, 1.2) + linha(preso ? `M${x - 2.7} ${y - 1}v-2.500a2.700 2.700 0 0 1 5.400 0v2.500` : `M${x - 2.7} ${y - 1}v-3a2.700 2.700 0 0 1 5.200-1`, p.tx, 1.5) + ret(x - .8, y + 1, 1.6, 3.2, p.painel);
  const sinc = (x, y, p) => linha(`M${x - 6} ${y - 4.5}h7.500v3.600h-7.500ZM${x - 6} ${y + 1}h7.500v3.600h-7.500ZM${x + 3.5} ${y - 3}h2.500v6h-2.500`, p.tx, 1.3);
  const olho = (x, y, vivo, p) => `<path d="M${x - 7} ${y}c3-4 5-4.800 7-4.800s4 .8 7 4.800c-3 4-5 4.800-7 4.800s-4-.8-7-4.800Z" fill="${vivo ? p.tx : p.fraco}"/>` + bola(x, y, 3.1, p.painel) + bola(x, y, 1.5, vivo ? p.tx : p.fraco) + (vivo ? '' : linha(`M${x - 6} ${y + 6}L${x + 6} ${y - 6}`, p.painel, 4) + linha(`M${x - 6} ${y + 6}L${x + 6} ${y - 6}`, p.fraco, 1.5));
  const mic = (x, y, p) => ret(x - 2.2, y - 6, 4.4, 7.5, p.tx, 2.2) + linha(`M${x - 4.3} ${y - 1}a4.300 4.300 0 0 0 8.600 0M${x} ${y + 3.5}v2.500M${x - 2.5} ${y + 6}h5`, p.tx, 1.2);
  const COL = [16, 42, 68, 93, 118];  // cadeado, faixa alvo, sync, olho ou M, S
  // O cabeçalho de uma faixa. y é o topo.
  function faixa(x, y, h, nome, p, o = {}) {
    const m = y + h / 2, som = nome[0] === 'A';
    return (o.alvo === false ? '' : ret(x + COL[1] - 13, y + 1, 26, h - 2.5, p.alvo, 3.5)) + cad(x + COL[0], m, p) + txt(nome, x + COL[1], m + 4, 11, o.alvo === false ? p.tx : '#fff', 600, meio) + sinc(x + COL[2], m, p) +
      (som ? txt('M', x + COL[3], m + 3.8, 10, p.tx, 500, meio) + txt('S', x + COL[4], m + 3.8, 10, p.tx, 500, meio) : olho(x + COL[3], m, o.olho !== false, p));
  }
  const guardadas = {};
  function onda(w, h, semente) {
    const k = [Math.round(w), h, semente].join(); if (guardadas[k]) return guardadas[k];
    let d = `M0 ${h}`; for (let i = 0; i <= w; i += 2) d += `L${i} ${n(h - h * (.14 + .8 * Math.pow(Math.abs(Math.sin(i * 1.7 + semente) * Math.cos(i * .37 + semente * 2)), 1.3) * (.35 + .65 * Math.abs(Math.sin(i * .045 + semente)))))}`;
    return (guardadas[k] = d + `L${n(w)} ${h}Z`);
  }
  // Um clipe da timeline. foto: o desenho da miniatura, em 64 x 36.
  function clip(x, y, w, h, nome, cor, o = {}) {
    if (w < 1) return '';
    const s = ret(x, y, w, h, cor, 2.5, 'stroke="#111" stroke-width=".8"'), letra = w > 34 ? txt(nome.length * 5.7 > w - 26 ? nome.slice(0, Math.max(1, Math.floor((w - 28) / 5.7))) + '…' : nome, x + 6, y + 12, 10.5, '#fff', 400) : '';
    if (o.som) return s + `<path transform="translate(${n(x)} ${n(y + h * .36)})" d="${onda(w, h * .62, o.som)}" fill="${COR.onda}"/>` + linha(`M${n(x)} ${n(y + h * .52)}H${n(x + w)}`, '#e9f3df', .8);
    const alt = h - 19, foto = o.foto && alt > 10 && w > 40 ? `<svg x="${n(x + 2)}" y="${n(y + 17)}" width="${n(alt * 16 / 9)}" height="${n(alt)}" viewBox="0 0 64 36">${o.foto}</svg>` : '';
    return s + letra + (h > 24 ? linha(`M${n(x)} ${n(y + 15.5)}H${n(x + w)}`, '#ffffff', .8, 'opacity=".55"') : '') + foto + (w > 60 ? fx(x + w - 15, y + 12, '#fff') : '') + (o.sel ? ret(x + .5, y + .5, w - 1, h - 1, 'none', 2.5, 'stroke="#fff" stroke-width="2.200"') : '');
  }
  const codigo = (s) => { const d = (v) => String(Math.floor(v)).padStart(2, '0'); return `00:${d(s / 60)}:${d(s % 60)}:${d((s % 1) * 24)}`; };
  function regua(id, x, y, w, t0, pps, passo, p) {  // y é a linha de baixo
    let s = ''; for (let i = Math.floor(t0 / passo) * 10; (i * passo / 10 - t0) * pps < w; i++) { const u = i * passo / 10, a = x + (u - t0) * pps; if (a < x - 60) continue; s += linha(`M${n(a)} ${y}v${i % 10 ? -5 : -10}`, i % 10 ? '#6a6a6a' : '#9a9a9a', 1); if (i % 10 === 0) s += txt(codigo(u), a, y - 14, 9.5, p.tx, 400, meio); }
    return recorte(id, x, y - 26, w, 27, s);
  }
  const agulha = (x, y, baixo, cor = PR.dest) => linha(`M${n(x)} ${y}V${baixo}`, cor, 1.4) + `<path d="M${n(x - 5)} ${y - 9}h10v6l-5 5-5-5Z" fill="${cor}"/>`;
  // A timeline inteira. Devolve o desenho e o topo de cada faixa.
  const CAB = 142, TOPO = 58;
  function linhaDoTempo(id, x, y, w, h, o, p = PR) {
    const topos = {}; let s = ret(x, y, w, h, p.painel), a = y + TOPO, tem = false;
    s += txt('×', x + 10, y + 15, 11, p.tx) + ret(x + 22, y + 7, 8, 8, COR.nest) + txt(o.nome || 'Sequence 01', x + 36, y + 15, 11, '#fff', 500) + linha(`M${x + 36} ${y + 20}h${largo(o.nome || 'Sequence 01') * 5.9}`, p.tx, 1.2);
    s += txt(codigo(o.agora || 0), x + 10, y + 34, 12, p.dest, 600) + ret(x + 8, y + 39, 17, 15, p.alto, 3) + linha(`M${x + 12} ${y + 44}h9M${x + 12} ${y + 49}h9M${x + 16.5} ${y + 41.5}v10`, p.tx, 1.2) + ret(x + 29, y + 39, 17, 15, p.alto, 3) + linha(`M${x + 34} ${y + 50}v-4a3.500 3.500 0 0 1 7 0v4`, p.tx, 2) + `<path d="M${x + 53} ${y + 42}h7v5l-3.500 4-3.500-4Z" fill="${p.tx}"/>`;
    s += regua(id + 'r', x + CAB, y + TOPO - 4, w - CAB, o.t0 || 0, o.pps || 40, o.passo || 2, p) + ret(x + CAB, y + TOPO - 3, w - CAB, 1.6, '#f0f000');
    for (const [nome, alt, est] of o.faixas) {
      if (nome[0] === 'A' && !tem) { tem = true; s += ret(x, a, w, 4, p.linha); a += 4; }
      topos[nome] = a; s += ret(x + CAB, a, w - CAB, alt, est && est.alvo === false ? p.painel : p.sel || '#262626') + ret(x, a + alt - 1, w, 1, p.linha) + faixa(x, a, alt, nome, p, est); a += alt;
    }
    s += linha(`M${x + CAB} ${y + TOPO}V${Math.min(a, y + h)}`, p.linha, 1);
    s += recorte(id, x + CAB, y + TOPO, w - CAB, h - TOPO, o.clipes(topos));
    if (o.agulha != null) s += recorte(id + 'a', x + CAB - 6, y, w - CAB + 6, h, agulha(x + CAB + o.agulha, y + TOPO - 8, y + h, p.dest));
    return { s, topos };
  }
  // As imagens entram uma vez só, em IMAGENS, e as cenas apontam para elas: recriadas a cada quadro, piscariam.
  const CASA = typeof document !== 'undefined' && document.currentScript ? new URL('img/', document.currentScript.src).href : 'img/';
  const IMAGENS = '<defs>' + [['coelho', 306, 480], ['neon', 288, 162], ['vortice', 288, 162], ['raios', 288, 162], ['ondas', 288, 162], ['neon-filme', 2304, 1458]].map(([m, w, h]) => `<image id="img-${m}" href="${CASA}${m}.webp" width="${w}" height="${h}" preserveAspectRatio="none"/>`).join('') + '</defs>';
  // O coelho do Threshold, com origem no meio do corpo; a coroa fica entre as orelhas dele.
  const corpo = () => '<use href="#img-coelho" transform="translate(-41 -84) scale(.268)"/>';
  const coroa = () => '<g transform="translate(0 -6)"><path d="M-19-34L-23-60L-11-49L0-66L11-49L23-60L19-34Z" fill="#f7b924" stroke="#3a2600" stroke-width="2.500" stroke-linejoin="round"/><path d="M-19-40H19" stroke="#3a2600" stroke-width="1.500"/><circle cy="-66" r="3.500" fill="#fff" stroke="#3a2600" stroke-width="1.500"/></g>';
  const fundo = (nome) => `<use href="#img-${nome}" transform="scale(1.1111)"/>`;
  // O vídeo do monitor é uma folha de 8 x 9 quadros, a 15 por segundo; o fim se funde com o começo.
  const filme = (s) => { const q = Math.floor(Math.max(0, s) * 15) % 72; return `<svg width="320" height="180" viewBox="${q % 8 * 288} ${Math.floor(q / 8) * 162} 288 162"><use href="#img-neon-filme"/></svg>`; };
  const foto = (boneco, f = 'neon') => `<g transform="scale(.2)">${fundo(f)}${boneco}</g>`;  // a mesma cena, na miniatura do clipe
  const recortada = (d) => `<rect width="64" height="36" fill="#4a4a55"/>${d}`, FCOELHO = recortada(`<g transform="translate(32 22) scale(.27)">${corpo()}</g>`), FCOROA = recortada(`<g transform="translate(32 47) scale(.58)">${coroa()}</g>`);
  function monitor(x, y, w, h, dentro, agora, p = PR) {
    const a = h - 58, l = a * 16 / 9 > w - 12 ? w - 12 : a * 16 / 9, alt = l * 9 / 16, ix = x + (w - l) / 2, iy = y + 24 + (a - alt) / 2, bx = x + w / 2;
    return ret(x, y, w, h, p.painel) + txt('Program: Sequence 01', x + 10, y + 15, 11, '#fff', 500) + `<svg x="${n(ix)}" y="${n(iy)}" width="${n(l)}" height="${n(alt)}" viewBox="0 0 320 180">${dentro}</svg>` + txt(codigo(agora), x + 10, y + h - 15, 10.5, p.dest, 600) +
      (w > 190 ? `<path d="M${bx - 4} ${y + h - 23}l8 5-8 5Z" fill="${p.tx}"/>` + linha(`M${bx - 20} ${y + h - 23}l-6 5 6 5M${bx + 21} ${y + h - 23}l6 5-6 5`, p.tx, 1.5) : '');
  }
  // Effect Controls. linhas: ['Motion'] é um grupo; ['Position', 'valores', animado, aceso] uma propriedade.
  const LIN = 20;
  function controles(x, y, w, h, clipeNome, linhas, p = PR) {
    let s = ret(x, y, w, h, p.painel) + txt('Effect Controls', x + 10, y + 15, 11, '#fff', 500) + linha(`M${x + 10} ${y + 20}h78`, p.tx, 1.2) + ret(x + 8, y + 27, w - 16, 18, p.alto, 3) + txt(clipeNome, x + 16, y + 40, 10.5, '#fff') + txt('Video', x + 10, y + 61, 10.5, p.tx);
    linhas.forEach(([nome, valor, anim, op = 1], i) => {
      const m = y + 76 + i * LIN, g0 = valor == null; if (op <= 0) return;
      s += g(ret(x, m + 9.5, w, 1, p.linha) + (g0 ? seta(x + 12, m, true, p.tx) + fx(x + 22, m + 4, p.tx) + txt(nome, x + 37, m + 4, 10.8, '#e4e4e4') : seta(x + 24, m, false, p.tx) + bola(x + 38, m + .5, 4.2, 'none', `stroke="${anim ? p.dest : p.tx}" stroke-width="1.300"`) + linha(`M${x + 38} ${m + .5}l2-2M${x + 36.5} ${m - 5.5}h3`, anim ? p.dest : p.tx, 1.2) + txt(nome, x + 48, m + 4, 10.8, p.tx) + txt(valor, x + 108, m + 4, 10.8, p.dest) + (anim && w > 180 ? linha(`M${x + w - 38} ${m - 3}l-4 3 4 3ZM${x + w - 18} ${m - 3}l4 3-4 3Z`, p.fraco, 1) + losango(x + w - 28, m, 4.2, p.dest) : '')), op);
    });
    return s;
  }
  // Texto que na tradução não cabe em w: aperta até caber.
  const cabe = (s, w, letra) => largo(s) * letra > w ? `textLength="${n(w)}" lengthAdjust="spacingAndGlyphs"` : '';
  // Menu do Windows, claro como o Premiere abre. novo: o item que o mod pôs.
  function menu(x, y, w, itens, novo, sobre) {
    let s = ret(x + 2, y + 3, w, itens.length * 21 + 8, '#000', 6, 'opacity=".35"') + ret(x, y, w, itens.length * 21 + 8, '#f9f9f9', 6, 'stroke="#c9c9c9"');
    itens.forEach((m, i) => { const a = y + 4 + i * 21, v = i === novo; s += (v ? ret(x + 4, a, w - 8, 21, i === sobre ? VERM : '#fbdada', 4) : i === sobre ? ret(x + 4, a, w - 8, 21, '#e4e4e4', 4) : '') + txt(m, x + 16, a + 14.5, 11, v && i === sobre ? '#fff' : v ? '#8f1414' : '#1a1a1a', v ? 600 : 400, cabe(m, w - 24, v ? 6.4 : 5.9)); });
    return s;
  }
  const pilula = (s, x, y, cor, letra = '#fff', larg = largo(s) * 6.3 + 26) => (x = Math.max(larg / 2 + 5, Math.min(635 - larg / 2, x)), ret(x - larg / 2, y - 12, larg, 24, cor, 12) + txt(s, x, y + 4, 11.5, letra, 600, meio));
  // Um balão que aponta para o que mudou.
  const balao = (s, x, y, com, op) => g(pilula(s, x, y, com ? VERM : '#fff', com ? '#fff' : '#111'), op, `translate(0 ${n((1 - op) * 6)})`);

  // Três peças que só as cenas de cenas.js usam. Nos GIFs do README, visual.js troca por outras mais trabalhadas.
  function solta(dentro) { return `<g style="filter:drop-shadow(0 5px 8px rgba(0,0,0,.55))">${dentro}</g>`; }
  function ferramentas(x, y, h, p = PR) {
    const D = ['M-5-3h6M-5 0h4M-5 3h6M3-4l4 4-4 4', 'M-5 0h10M-5 0l2.500-2.500M-5 0l2.500 2.500M5 0l-2.500-2.500M5 0l-2.500 2.500', 'M-5 1L1-5L5-1L-1 5Z', 'M-6-5v10M6-5v10M-4 0h8', 'M-5 5l2-6 5-5 4 4-5 5Z', 'M-5-4h10v8h-10Z', 'M-5-3v-2h10v2M0-5v10M-2 5h4'];
    let s = ret(x, y, 26, h, p.painel) + ret(x + 4, y + 7, 18, 18, p.dest, 3.5) + `<path d="M${x + 10} ${y + 10.5}v11l3-2.600 5-.2Z" fill="#fff"/>`;
    for (let i = 0; i < D.length && 40 + i * 23 < h - 8; i++) s += g(linha(D[i], p.tx, 1.15), 1, `translate(${x + 13} ${y + 40 + i * 23}) scale(.92)`);
    return s;
  }
  // Cartão de ajuda: o mouse de verdade, a tecla e o que a mão está fazendo.
  function mao(x, y, texto, o = {}) {
    const lt = o.tecla ? o.tecla.length * 7.4 + 20 : 0, w = 70 + (lt ? lt + 10 : 0) + largo(texto) * 6.9, mx = x - w / 2 + 14, my = y + 7, aceso = o.aceso || o.preso, kx = mx + 40; let r = '';
    for (let i = 0; i < 3; i++) { const a = ((i * 5 + (o.gira || 0) * 40) % 15 + 15) % 15; if (a > .5 && a < 12.5) r += ret(mx + 12.5, my + 7 + a, 4, 1.7, aceso ? '#fff' : '#777', .8); }
    return ret(x - w / 2, y, w, 58, '#19191c', 12, 'stroke="#3c3c42"') + ret(mx, my, 29, 44, '#2b2b2e', 14.5, `stroke="${aceso ? '#fff' : '#8a8a8a'}" stroke-width="1.400"`) + ret(mx + 10.5, my + 6, 8, 15, o.preso ? VERM : '#0c0c0d', 4, aceso ? `stroke="${ROSA}" stroke-width="1.300"` : '') + (o.preso ? '' : r) +
      (lt ? ret(kx, y + 17, lt, 22, '#f4f4f5', 5) + txt(o.tecla, kx + lt / 2, y + 32, 12, '#18181a', 700, meio) : '') + txt(texto, kx + (lt ? lt + 10 : 0), y + 33.5, 13, '#fff', 600);
  }

  // ------------------------------------------------------------ Tema
  const CINZA = ['Cinza do Premiere', { ...PR, sup: '#1d1d1d' }, ['#000000', '#1d1d1d', '#303030', '#3a3a3a', '#c4c4c4', '#3d8ff2']];
  const paleta = (nome, vao, painel, sup, alto, bor, tx, dest) => [nome, { ...PR, vao, painel, campo: vao, sup, sel: sup, alto, linha: bor, tx, fraco: tx, dest, alvo: dest, janela: painel, letra: tx }, [vao, painel, sup, alto, bor, tx, dest]];
  const PALETAS = [paleta('Threshold', '#050505', '#070707', '#090909', '#101010', '#202020', '#ffffff', '#dc2626'), paleta('Miku', '#061014', '#0a1920', '#10262d', '#173740', '#28515c', '#ddfbff', '#63f3ee'),
    paleta('Violet', '#0a0414', '#120827', '#1c0c3b', '#2a1257', '#4b2088', '#e2d4fa', '#6d28d9'), paleta('Ember', '#0c0703', '#140b04', '#1f1206', '#2e1a08', '#55300c', '#fbe3c8', '#c2560a'), paleta('Blossom', '#120a0e', '#180d13', '#241320', '#341b2e', '#5a2c4a', '#fbdce8', '#d96a9b')];
  const BONECO = `<g transform="translate(160 130)">${corpo()}</g>`;
  function janela(p, k) {
    let s = ret(0, 0, 640, 322, p.vao) + ret(0, 0, 640, 34, p.janela) + ret(6, 4, 11, 11, '#00005b', 2) + txt('Pr', 11.5, 12.5, 7.5, '#9999ff', 700, meio) + txt('Adobe Premiere - Projeto.prproj', 22, 13, 10, p.letra) + linha('M572 9h8M594 5h8v8h-8ZM618 5l8 8M626 5l-8 8', p.letra, 1);
    s += ['File', 'Edit', 'Clip', 'Sequence', 'Markers', 'Graphics and Titles', 'View', 'Window', 'Help'].map((m, i) => txt(m, [6, 31, 58, 84, 137, 181, 276, 306, 350][i], 28, 10, p.letra)).join('');
    s += ret(0, 35, 640, 18, p.painel) + txt('Import', 28, 47.5, 9.5, p.tx) + txt('Edit', 66, 47.5, 9.5, p.tx, 600) + linha('M66 51.500h17', p.tx, 1.2) + txt('Export', 92, 47.5, 9.5, p.tx) + linha('M10 46l5-4 5 4M11.500 46v3.500h7v-3.500', p.tx, 1.2);
    s += ret(0, 55, 226, 118, p.painel) + txt('Effect Controls', 8, 67, 9, p.tx) + txt('Project: Projeto', 82, 67, 9, p.tx, 600) + linha('M82 70.500h64', p.tx, 1.2) + ret(8, 75, 116, 11, p.campo, 2, `stroke="${p.linha}"`) + bola(15, 80, 2.4, 'none', `stroke="${p.tx}"`);
    [FCOELHO, foto(''), `<rect width="64" height="36" fill="#101010"/><path transform="translate(4 8)" d="${onda(56, 20, 3)}" fill="#29c48f"/>`].forEach((f, i) => { s += `<svg x="${8 + i * 71}" y="92" width="66" height="37" viewBox="0 0 64 36" preserveAspectRatio="none">${f}</svg>` + (i ? '' : ret(8, 92, 66, 37, 'none', 0, `stroke="${p.dest}" stroke-width="1.600"`)) + txt(['coelho.png', 'neon.mp4', 'música.wav'][i], 9 + i * 71, 139, 8.5, p.tx); });
    s += ret(0, 156, 226, 1, p.linha) + ret(8, 161, 9, 8, p.alto, 2) + ret(21, 161, 9, 8, p.dest, 2) + ret(34, 161, 9, 8, p.alto, 2) + linha('M52 165h34', p.tx, 1) + bola(66, 165, 2.6, p.painel, `stroke="${p.tx}"`);
    s += ret(229, 55, 256, 118, p.painel) + txt('Program: Sequence 01', 237, 67, 9, p.tx, 600) + `<svg x="293" y="73" width="128" height="72" viewBox="0 0 320 180">${filme(0)}${BONECO}</svg>` + txt('00:00:04:12', 237, 155, 9.5, p.dest, 600) + ret(237, 160, 240, 1.2, p.linha) + ret(237, 160, 74, 1.6, p.dest) + `<path d="M354 164l7 4-7 4Z" fill="${p.tx}"/>`;
    s += ret(488, 55, 152, 118, p.painel) + txt('Properties', 496, 67, 9, p.tx, 600) + ['Position', 'Scale', 'Rotation', 'Opacity'].map((m, i) => txt(m, 496, 87 + i * 18, 9, p.tx) + txt(['960  540', '100', '0,0', '100 %'][i], 566, 87 + i * 18, 9, p.dest) + ret(488, 93 + i * 18, 152, 1, p.linha)).join('');
    s += ret(0, 176, 22, 146, p.painel) + ret(4, 181, 14, 14, p.dest, 3) + '<path d="M8.500 184v8l2-2 3.500 0Z" fill="#fff"/>' + [0, 1, 2, 3, 4].map((i) => linha(['M7 208h8M12 205l3 3-3 3', 'M7 230l8-5M7 225l8 5', 'M7 243v8M15 243v8M9 247h4', 'M7 270l6-8 2 2-6 6Z', 'M7 282h8M11 282v8'][i], p.tx, 1.3)).join('');
    s += linhaDoTempo('t' + k, 25, 176, 596, 146, { agora: 4.5, pps: 42, faixas: [['V2', 22, { alvo: false }], ['V1', 30], ['A1', 32]], agulha: 189, clipes: (y) => clip(200, y.V2, 118, 21, 'Título', COR.titulo) + clip(334, y.V2, 190, 21, 'coelho.png', COR.imagem, { sel: true }) + clip(167, y.V1, 190, 29, 'raios.mp4', COR.video, { foto: foto('', 'raios') }) + clip(358, y.V1, 262, 29, 'neon.mp4', COR.video, { foto: foto('') }) + clip(167, y.A1, 453, 31, 'música.wav', COR.som, { som: 2 }) }, p).s;
    return s + ret(624, 176, 16, 146, p.painel) + ret(628, 184, 3.5, 130, p.vao) + ret(633, 184, 3.5, 130, p.vao) + ret(628, 236, 3.5, 78, '#3fae49') + ret(633, 228, 3.5, 86, '#3fae49');
  }
  const amostras = (p, op) => g(p[2].map((c, i) => bola(24 + i * 21, 341, 7.5, c, 'stroke="rgba(255,255,255,.3)"')).join('') + txt(p[0], 622, 346, 15, C.texto, 600, fim), op);
  function tema(t, com) {
    if (!com) return janela(CINZA[1], 'a') + amostras(CINZA, 1);
    const passo = 1.45, i = Math.min(PALETAS.length - 1, Math.floor(t / passo)), p = vai(t - i * passo, .15, .95), antes = i ? PALETAS[i - 1] : CINZA;
    return janela(antes[1], 'a') + (p > 0 ? `<clipPath id="demo-corte"><path d="M0 0H${n(p * 740)}L${n(p * 740 - 100)} 322H0Z"/></clipPath><g clip-path="url(#demo-corte)">${janela(PALETAS[i][1], 'b')}</g>` : '') +
      (p > 0 && p < 1 ? linha(`M${n(p * 740)} 0L${n(p * 740 - 100)} 322`, PALETAS[i][1].dest, 3) : '') + amostras(antes, 1 - p * 2) + amostras(PALETAS[i], p * 2 - 1);
  }

  // ------------------------------------------------------------ Curvas
  function curva(x1, y1, x2, y2) {  // a mesma conta do cubic-bezier do CSS
    const b = (a, c, u) => 3 * a * u * (1 - u) * (1 - u) + 3 * c * u * u * (1 - u) + u * u * u;
    return (x) => { let a = 0, c = 1; for (let i = 0; i < 22; i++) { const u = (a + c) / 2; if (b(x1, x2, u) < x) a = u; else c = u; } return b(y1, y2, (a + c) / 2); };
  }
  function curvas(t, com) {
    const d1 = com ? vai(t, 2, 2.8) : 0, d2 = com ? vai(t, 3.1, 3.9) : 0, k = [mix(.33, .8, d1), mix(.33, 0, d1), mix(.67, .2, d2), mix(.67, 1, d2)], f = curva(...k);
    const ini = com ? 4.2 : .4, anda = t < ini ? 0 : lim(((t - ini) % 1.9) / 1.35), v = f(anda), px = mix(60, 260, v), W = 420, D = 178, kx0 = 214, kx1 = 388, ag = mix(kx0, kx1, anda);
    let s = ret(0, 0, 640, 360, '#000') + controles(0, 0, W, 360, 'Sequence 01 - coelho.png', []);
    [['Motion'], ['Position', n(px * 6).toFixed(0) + '  540', true], ['Scale', '100,0'], ['Rotation', '0,0'], ['Anchor Point', ''], ['Opacity'], ['Opacity', '100 %'], ['Time Remapping']].forEach(([nome, valor, anim], i) => {
      const m = 76 + i * LIN, g0 = valor == null; if (anim) s += ret(0, m - 10, D, LIN, '#2a2a2a');
      s += ret(0, m + 9.5, D, 1, PR.linha) + (g0 ? seta(12, m, i !== 7, PR.tx) + fx(22, m + 4, PR.tx) + txt(nome, 37, m + 4, 10.8, '#e4e4e4') : seta(24, m, false, PR.tx) + bola(38, m + .5, 4.2, 'none', `stroke="${anim ? PR.dest : PR.tx}" stroke-width="1.300"`) + linha(`M38 ${m + .5}l2-2M36.500 ${m - 5.5}h3`, anim ? PR.dest : PR.tx, 1.2) + txt(nome, 48, m + 4, 10.8, PR.tx) + txt(valor, 116, m + 4, 10.8, PR.dest));
    });
    s += linha(`M${D} 50V338`, PR.linha, 1) + ret(0, 338, W, 1, PR.linha) + txt(codigo(1 + anda * 1.4), 10, 353, 10.5, PR.dest, 600);
    const ab = com ? vai(t, 1, 1.45, solto) : 0;
    // De fábrica: a régua, a barra do clipe e os losangos na linha da propriedade.
    if (ab < 1) s += g(regua('cr', D, 66, W - D, .6, 84, 1, PR) + ret(D, 68, W - D, 1, PR.linha) + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ret(D, 76 + i * LIN + 9.5, W - D, 1, '#292929')).join('') + losango(kx0, 96, 5.5, PR.dest) + losango(kx1, 96, 5.5, PR.dest) + linha(`M${n(ag)} 60V336`, PR.dest, 1.4) + `<path d="M${n(ag - 5)} 57h10v6l-5 5-5-5Z" fill="${PR.dest}"/>`, 1 - ab);
    if (ab) {
      const yb = 270, yt = 134, Q = (a, b) => [mix(kx0, kx1, a), mix(yb, yt, b)], a = Q(0, 0), b = Q(1, 1), h1 = Q(k[0], k[1]), h2 = Q(k[2], k[3]);
      let q = ret(D + 1, 50, W - D - 1, 288, PR.painel) + ret(D + 8, 54, 86, 17, PR.campo, 3, `stroke="${PR.linha}"`) + txt('Position', D + 16, 66, 10.5, '#fff') + seta(D + 84, 62, true, PR.tx) + ret(D + 102, 54, 42, 17, PR.alto, 3) + txt('Valor', D + 123, 66, 10.5, '#fff', 500, meio) + txt('Velocidade', D + 154, 66, 10.5, PR.fraco) + ret(D, 75, W - D, 1, PR.linha);
      q += regua('cg', D, 104, W - D, .6, 84, 1, PR) + ret(D, 106, W - D, 1, PR.linha) + [0, .5, 1].map((u) => ret(D, mix(yb, yt, u), W - D, 1, PR.linha) + txt(['360', '960', '1560'][u * 2], D + 5, mix(yb, yt, u) - 3, 9, PR.fraco)).join('') + ret(D, 288, W - D, 1, PR.linha) + txt('Curvas prontas', D + 20, 301, 10, PR.tx) + seta(D + 11, 298, true, PR.tx);
      q += ['M0 14L22 0', 'M0 14C10 14 12 0 22 0', 'M0 14C16 14 6 0 22 0', 'M0 14C2 2 8 0 22 0', 'M0 14C14 14 20 12 22 0'].map((d, i) => g(linha(d, i === 2 ? PR.tx : PR.fraco, 1.3) + txt(['Reta', 'Suave', 'Forte', 'Chega', 'Sai'][i], 11, 26, 9, PR.fraco, 400, meio), 1, `translate(${D + 16 + i * 45} 307)`)).join('');
      q += linha(`M${n(ag)} 102V288`, PR.dest, 1.2) + `<path d="M${n(ag - 5)} 96h10v6l-5 5-5-5Z" fill="${PR.dest}"/>` + `<path d="M${a}C${h1} ${h2} ${b}V${yb}H${a[0]}Z" fill="${VERM}" opacity=".13"/>` + linha(`M${a}C${h1} ${h2} ${b}`, VERM, 3) + linha(`M${a}L${h1}M${b}L${h2}`, '#fff', 1.2) + bola(...h1, 4.8, '#fff') + bola(...h2, 4.8, '#fff') + ret(a[0] - 4, a[1] - 4, 8, 8, '#fff', 1) + ret(b[0] - 4, b[1] - 4, 8, 8, '#fff', 1) + (t >= ini ? bola(...Q(anda, v), 5.5, VERM, 'stroke="#fff" stroke-width="2"') : '');
      s += g(q, ab);
      const m1 = Q(.33, .33), m2 = Q(.67, .67), p1 = t > 2 && t < 2.8, p2 = t > 3.1 && t < 3.9;
      s += g(mouse(...(p1 ? h1 : p2 ? h2 : passeio(t, [[0, 470, 300], [.7, 354, 348], [1.2, 354, 348], [1.9, ...m1], [2.8, ...h1], [3.05, ...m2], [3.9, ...h2], [4.3, 400, 320]])), t, [.85, 2, 3.1], p1 || p2), 1 - vai(t, 4, 4.3));
    }
    s += (com ? ret(345, 340.5, 19, 17, ab ? '#4a1719' : PR.alto, 3) + linha('M349 353c6 0 5-9 11-9', ab ? ROSA : VERM, 1.8) : '') + `<path d="M374 344h10l-4 5v5l-2-1.500V349Z" fill="${PR.tx}"/>` + linha('M394 344l5 4-5 4ZM402 344v8', PR.tx, 1.2);
    if (com && t < 1.3 && t > .3) s += mouse(...passeio(t, [[0, 470, 300], [.7, 354, 348], [1.3, 354, 348]]), t, [.85]);
    // Os pontinhos do caminho aparecem no monitor do Premiere; quanto mais juntos, mais devagar.
    let trilho = ''; for (let i = 0; i <= 16; i++) trilho += bola(mix(60, 260, f(i / 16)), 126, 3.6, '#fff', 'stroke="#170a30" stroke-width="1.200"');
    s += monitor(424, 0, 216, 186, filme(t) + trilho + `<g transform="translate(${n(px)} 126) scale(.9)">${corpo()}</g>`, 1 + anda * 1.4) + ret(424, 190, 216, 170, PR.painel);
    return s + txt('O caminho no monitor', 436, 212, 11, PR.tx, 500) + txt(com ? 'Junto: devagar' : 'Pontos iguais:', 436, 236, 15, '#fff', 600) + txt(com ? 'Longe: rápido' : 'velocidade igual', 436, 257, 15, '#fff', 600) + linha('M440 300H620', PR.linha, 1.5) + [...Array(13)].map((_, i) => bola(mix(440, 620, f(i / 12)), 300, 3.6, com ? VERM : '#8fb8ee')).join('') + bola(mix(440, 620, v), 300, 8, '#fff', `stroke="${com ? VERM : PR.dest}" stroke-width="3"`);
  }

  // ------------------------------------------------------------ Arrastar nas faixas
  function faixas(t, com) {
    const quando = [0, 1, 2, 3, 4].map((i) => (com ? 1 + i * .27 : .8 + i * .95)), fora = quando.map((q) => t >= q), X = COL[3], alt = 50, Y = (i) => TOPO + alt * (i + .5), feitos = fora.filter(Boolean).length;
    const est = (i) => ({ olho: !fora[i], alvo: i === 4 });
    const cam = (i, dentro) => g(dentro, 1 - vai(t, quando[i], quando[i] + .2));
    let s = ret(0, 0, 640, 360, '#000') + linhaDoTempo('f', 0, 0, 412, 360, { agora: 2.4, pps: 46, faixas: [['V5', alt, est(0)], ['V4', alt, est(1)], ['V3', alt, est(2)], ['V2', alt, est(3)], ['V1', alt, est(4)], ['A1', 48]], agulha: 112, clipes: (y) =>
      clip(182, y.V5, 150, 49, 'Título', COR.titulo) + clip(158, y.V4, 230, 49, 'coroa.png', COR.imagem, { foto: FCOROA }) + clip(158, y.V3, 230, 49, 'coelho.png', COR.imagem, { foto: FCOELHO }) +
      clip(142, y.V2, 172, 49, 'barras.png', COR.imagem, { foto: recortada('<path d="M0 0h64v5H0ZM0 31h64v5H0Z" fill="#000"/>') }) + clip(142, y.V1, 270, 49, 'neon.mp4', COR.video, { foto: foto('') }) + clip(142, y.A1, 270, 47, 'música.wav', COR.som, { som: 5 }) }).s;
    s += monitor(418, 0, 222, 192, '<rect width="320" height="180" fill="#000"/>' + cam(4, filme(t)) + cam(3, '<path d="M0 0h320v22H0ZM0 158h320v22H0Z" fill="#000"/>') + `<g transform="translate(214 124) scale(.95)">${cam(2, corpo())}${cam(1, coroa())}</g>` + cam(0, txt('MEU', 32, 88, 34, '#fff', 800, 'stroke="#111" stroke-width="5" paint-order="stroke"') + txt('VÍDEO', 32, 122, 34, '#fff', 800, 'stroke="#111" stroke-width="5" paint-order="stroke"')), 2.4) + ret(418, 198, 222, 162, PR.painel);
    s += txt(com ? (t < 1 ? 0 : 1) : feitos, 529, 288, 72, com ? ROSA : '#fff', 700, meio) + txt(com ? 'gesto para as 5 faixas' : feitos === 1 ? 'clique' : 'cliques', 529, 318, 13, PR.tx, 500, meio);
    const preso = com && t > 1 && t < 2.35, y = com ? (t < 1 ? mix(300, Y(0), vai(t, .2, .85)) : mix(Y(0), Y(4), lim((t - 1) / 1.08))) : passeio(t, quando.flatMap((q, i) => [[i ? q - .3 : .3, X, i ? Y(i) : 250], [q + .3, X, Y(i)]]))[1];
    if (com) s += ret(X - 12, Y(0) - 15, 24, (y - Y(0) + 30) * vai(t, .95, 1.05), VERM, 7, `opacity="${n(.34 * (1 - vai(t, 2.5, 2.9)))}"`) + ret(X - 12, Y(0) - 15, 24, (y - Y(0) + 30) * vai(t, .95, 1.05), 'none', 7, `stroke="${VERM}" stroke-width="1.600" opacity="${n(1 - vai(t, 2.5, 2.9))}"`);
    return s + mouse(com && t < 1 ? mix(250, X, vai(t, .2, .85)) : X + 1, y, t, com ? [1] : quando, preso);
  }

  // ------------------------------------------------------------ Aninhar
  function aninhar(t, com) {
    const TM = .75, TJ = 2, OK = com ? 4.1 : 3.2, feito = vai(t, OK + .25, OK + .6), foi = feito > .5, EW = 232, X = EW + 5, some = com ? 0 : feito;
    const linhas = [['Motion'], ['Position', foi && !com ? '960  540' : '612  480', !(foi && !com)], ['Scale', foi && !com ? '100,0' : '135,0', !(foi && !com)], ['Rotation', '0,0'], ['Opacity'], ['Opacity', '100 %'], ['Lumetri Color', null, false, 1 - some], ['Exposure', '1,2', false, 1 - some], ['Contrast', '18,0', false, 1 - some]];
    let s = ret(0, 0, 640, 360, '#000') + controles(0, 0, EW, 360, foi ? 'Sequence 01 - Nested Sequence 01' : 'Sequence 01 - coelho.png', linhas);
    s += linhaDoTempo('n', X, 0, 640 - X, 360, { agora: 1.5, pps: 40, faixas: [['V3', 44, { alvo: false }], ['V2', 62], ['V1', 62], ['A1', 58], ['A2', 58]], agulha: 60, clipes: (y) =>
      clip(X + CAB + 14, y.V2, 178, 61, foi ? 'Nested Sequence 01' : 'coelho.png', foi ? COR.nest : COR.imagem, { sel: true, foto: FCOELHO }) + clip(X + CAB, y.V1, 262, 61, 'vórtice.mp4', COR.video, { foto: foto('', 'vortice') }) + clip(X + CAB, y.A1, 262, 57, 'música.wav', COR.som, { som: 5 }) }).s;
    const cx = X + CAB + 60, cy = 148, am = vai(t, TM, TM + .15) * (1 - vai(t, TJ - .15, TJ));
    s += g(menu(cx, cy, 150, ['Cut', 'Copy', 'Nest...', 'Speed/Duration...', 'Rename...'], -1, t > TM + .55 ? 2 : -1), am);
    const ab = vai(t, TJ, TJ + .25, solto) * (1 - vai(t, OK + .1, OK + .25)), jx = com ? 150 : 170, jw = com ? 340 : 300, jh = com ? 232 : 134, jy = com ? 66 : 106;
    const escolheu = com && t > 2.95;
    if (ab) {
      let j = ret(jx + 3, jy + 5, jw, jh, '#000', 8, 'opacity=".5"') + ret(jx, jy, jw, jh, PR.painel, 8, 'stroke="#555"') + `<path d="M${jx} ${jy + 8}a8 8 0 0 1 8-8h${jw - 16}a8 8 0 0 1 8 8v20H${jx}Z" fill="#f3f3f3"/>` + txt(com ? 'Aninhar' : 'Nested Sequence Name', jx + 10, jy + 18.5, 11.5, '#1a1a1a') + linha(`M${jx + jw - 20} ${jy + 10}l8 8M${jx + jw - 12} ${jy + 10}l-8 8`, '#1a1a1a', 1.2);
      const fxx = com ? jx + 124 : jx + 60, cor = com ? VERM : '#0d66d0';
      j += txt(com ? 'Nome da sequência:' : 'Name:', jx + 16, jy + 56, 11, PR.tx) + ret(fxx, jy + 41, jx + jw - 18 - fxx, 24, '#111', 4, `stroke="${com ? '#555' : cor}" stroke-width="1.500"`) + (com ? '' : ret(fxx + 6, jy + 46, 116, 14, '#0d66d0')) + txt('Nested Sequence 01', fxx + 8, jy + 57, 11, '#fff');
      if (com) j += [['Deixar todos os atributos no clipe', 'Movimento, efeitos e keyframes continuam no clipe', escolheu], ['Mover todos os atributos para a nova sequência', 'Vai tudo junto para dentro, como sempre', !escolheu]].map(([a, b, sim], i) => { const y = jy + 88 + i * 42; return bola(jx + 24, y, 6, 'none', `stroke="${sim ? VERM : PR.fraco}" stroke-width="1.700"`) + (sim ? bola(jx + 24, y, 3, VERM) : '') + txt(a, jx + 40, y + 4, 11.5, sim ? '#fff' : PR.tx, 500) + txt(b, jx + 40, y + 19, 10, PR.fraco); }).join('') + ret(jx + 16, jy + 170, jw - 32, 1, PR.linha) + ret(jx + 18, jy + 192, 12, 12, 'none', 2, `stroke="${PR.fraco}" stroke-width="1.400"`) + txt('Abrir a nova sequência', jx + 40, jy + 202, 11, PR.tx);
      const by = jy + jh - (com ? 46 : 40);
      j += ret(jx + jw - 148, by, 56, 25, cor, 12.5) + txt('OK', jx + jw - 120, by + 17, 11.5, '#fff', 600, meio) + ret(jx + jw - 84, by, 66, 25, 'none', 12.5, 'stroke="#8a8a8a" stroke-width="1.500"') + txt('Cancel', jx + jw - 51, by + 17, 11.5, PR.tx, 600, meio);
      s += g(j, ab, `translate(0 ${n((1 - ab) * 8)})`);
    }
    const ok = [jx + jw - 120, jy + jh - (com ? 32 : 26)], alvo = [cx + 60, cy + 58], rota = [[0, 600, 330], [TM - .15, cx, cy], [TM + .2, cx, cy], [TM + .7, ...alvo], [TJ, ...alvo]].concat(com ? [[2.8, jx + 26, jy + 90], [3.2, jx + 26, jy + 90]] : [], [[OK - .15, ...ok], [OK + .3, ...ok], [OK + 1, 560, 330]]);
    s += mouse(...passeio(t, rota), t, [TM - .05, TM + .95].concat(com ? [2.92] : [], [OK]));
    const fimm = vai(t, OK + .8, OK + 1.1);
    if (fimm) s += g(ret(3, 66, EW - 6, com ? 184 : 82, 'none', 5, `stroke="${com ? VERM : '#fff'}" stroke-width="2"`), fimm) + (com ? '' : g(ret(3, 188, EW - 6, 58, 'none', 5, 'stroke="#fff" stroke-width="1.500" stroke-dasharray="5 5"') + txt('Lumetri foi para dentro', EW / 2, 221, 11.5, PR.fraco, 500, meio), fimm)) + balao(com ? 'Tudo continua no clipe' : 'Keyframes foram para dentro', EW / 2, com ? 276 : 276, com, fimm);
    return s;
  }

  // ------------------------------------------------------------ Duplicar
  function duplicar(t, com) {
    const parte = com ? vai(t, 2.1, 2.9) : 0, dois = parte > .5, TE = com ? 4 : 1.5, m = vai(t, TE, TE + .5), PH = 148, NOME = 'Nested Sequence 01', TY = PH + 5;
    const bon = (p) => fundo('raios') + `<g transform="translate(160 130) scale(1.100)">${corpo()}${g(coroa(), p, `translate(0 ${n((1 - p) * -60)})`)}</g>`, mini = (p) => `<g transform="scale(.2)">${bon(p)}</g>`;
    const xa = mix(320, 190, parte), xb = mix(320, 450, parte), y1 = 34, IW = 142, IH = 80, x2 = 404;
    let s = ret(0, 0, 640, 360, '#000') + ret(0, 0, 640, PH, PR.painel) + txt('Project: Projeto', 10, 15, 11, '#fff', 500) + linha('M10 20h82', PR.tx, 1.2);
    const item = (x, nome, p, vivo) => `<svg x="${n(x - IW / 2)}" y="${y1}" width="${IW}" height="${IH}" viewBox="0 0 320 180">${bon(p)}</svg>` + ret(x - IW / 2, y1, IW, IH, 'none', 0, `stroke="${p > 0 && p < 1 ? '#fff' : vivo ? VERM : '#444'}" stroke-width="2"`) + ret(x + IW / 2 - 17, y1 + IH - 13, 14, 10, '#111', 1, `stroke="${PR.dest}"`) + linha(`M${n(x + IW / 2 - 14)} ${y1 + IH - 8}h8`, PR.dest, 1.5) + txt(nome, x - IW / 2, y1 + IH + 15, 11, vivo ? ROSA : PR.tx, vivo ? 600 : 400);
    s += item(xa, NOME, com ? 0 : m, false) + (parte ? g(item(xb, NOME + ' Copy', m, true), parte * 2) : '');
    s += linhaDoTempo('d', 0, TY, 640, 360 - TY, { agora: 1.5, pps: 62, faixas: [['V2', 26, { alvo: false }], ['V1', 72], ['A1', 48]], agulha: 96, clipes: (y) =>
      clip(150, y.V1, 246, 71, NOME, COR.nest, { foto: mini(com ? 0 : m) }) + clip(x2, y.V1, 226, 71, dois ? NOME + ' Copy' : NOME, dois ? '#7a1c1e' : COR.nest, { foto: mini(m), sel: com }) + clip(142, y.A1, 498, 47, 'música.wav', COR.som, { som: 4 }) }).s;
    const topo = TY + TOPO + 26, desce = (x, c) => `M${n(x)} ${PH - 14}C${n(x)} ${PH + 34} ${c} ${topo - 40} ${c} ${topo}`;  // quem usa qual sequência
    s += linha(desce(xa, 270), '#fff', 2.2) + linha(desce(xb, 515), dois ? VERM : '#fff', 2.2) + bola(270, topo, 4, '#fff') + bola(515, topo, 4, dois ? VERM : '#fff');
    if (com) {
      const ab = vai(t, .8, .95) * (1 - vai(t, 1.95, 2.1)), mx = 470, my = 216;
      s += g(menu(mx, my, 158, ['Nest...', 'Duplicar nest', 'Multi-Camera', 'Label', 'Rename...'], 1, t > 1.35 ? 1 : -1), ab);
      s += mouse(...passeio(t, [[0, 610, 345], [.7, mx, my], [1, mx, my], [1.5, mx + 70, my + 38], [2.4, mx + 70, my + 38], [3.7, 470, 96]]), t, [.75, 1.85, 3.95]);
    } else s += mouse(...passeio(t, [[.2, 610, 345], [1.25, 340, 96]]), t, [1.45]);
    return s + balao(com ? 'Só a cópia ganhou a coroa' : 'Os dois mudaram juntos', 320, 336, com, vai(t, TE + .7, TE + 1));
  }

  // ------------------------------------------------------------ Desfazer nest
  function desfazerNest(t, com) {
    // O vídeo é o mesmo antes e depois: só a timeline se abre.
    const PH = 158, TY = PH + 5, abre = com ? vai(t, 2.1, 2.8) : 0, a = Math.sin(t * 1.9), pose = `translate(${n(160 + a * 62)} 130) rotate(${n(a * 11)})`, H = 38, x = 200, w = 330;
    let s = ret(0, 0, 640, 360, '#000') + monitor(0, 0, 640, PH, fundo('raios') + g(corpo() + coroa(), 1, pose), 1 + t * .4);
    s += linhaDoTempo('u', 0, TY, 640, 360 - TY, { agora: 1 + t * .4, pps: 62, faixas: [['V3', H, { alvo: false }], ['V2', H, { alvo: false }], ['V1', H]], agulha: 90 + t * 14, clipes: (y) => {
      const sai = (f, nome, cor, im) => clip(x, mix(y.V1, y[f], abre), w, H - 1, nome, cor, { foto: im, sel: true });
      return abre > 0 ? sai('V1', 'raios.mp4', COR.video, foto('', 'raios')) + sai('V2', 'coelho.png', '#7a1c1e', FCOELHO) + sai('V3', 'coroa.png', '#7a1c1e', FCOROA) : clip(x, y.V1, w, H - 1, 'Nested Sequence 01', COR.nest, { foto: foto(corpo() + coroa(), 'raios'), sel: com });
    } }).s;
    if (!com) return s + mouse(...passeio(t, [[.2, 610, 345], [1.1, 380, 318]]), t, [1.2]) + balao('Tudo preso num bloco só', 360, 262, false, vai(t, 1.4, 1.7));
    const mx = 400, my = 212;
    s += g(menu(mx, my, 158, ['Nest...', 'Desfazer nest', 'Multi-Camera', 'Label', 'Rename...'], 1, t > 1.35 ? 1 : -1), vai(t, .8, .95) * (1 - vai(t, 1.95, 2.1)));
    return s + mouse(...passeio(t, [[0, 610, 345], [.7, mx, my + 100], [1, mx, my + 100], [1.5, mx + 70, my + 38], [2.3, mx + 70, my + 38], [3.2, 600, 200]]), t, [.75, 1.85]) + balao('Cada clipe na sua faixa, com a mesma animação', 320, 142, true, vai(t, 3, 3.3));
  }

  // ------------------------------------------------------------ Memória leve
  function memoria(t, com) {
    const limpa = lim((t - 1.1) / .45), volta = com ? lim((t - 1.6) / .4) : lim((t - 1.9) / 4.2) * .92, cols = 24, tot = cols * 7, sono = com ? vai(t, 3.1, 3.8) : 0;
    let s = ret(0, 0, 640, 360, '#000') + ret(0, 0, 424, 168, PR.painel) + txt('RAM do Premiere', 12, 18, 11.5, '#fff', 500) + ret(429, 0, 211, 168, PR.painel) + txt('Abertos, sem uso', 441, 18, 11.5, '#fff', 500);
    for (let i = 0; i < tot; i++) { const c = i % cols, l = Math.floor(i / cols), tem = c / cols >= limpa || (i * 89 % tot) / tot < volta; s += ret(12 + c * 16.8, 30 + l * 18.6, 13.5, 14.5, tem ? (com && t > 1.6 ? VERM : PR.dest) : '#2a2a2a', 3, tem ? `opacity="${n(.62 + (i * 31 % 10) * .038)}"` : ''); }
    if (limpa > 0 && limpa < 1) s += ret(10 + limpa * 404, 26, 4, 134, '#fff', 2);
    ['Painel de extensão', 'Outro painel', 'After escondido'].forEach((m, i) => { const y = 30 + i * 45; s += g(ret(441, y, 187, 38, '#262626', 5) + (i === 2 ? ret(450, y + 9, 20, 20, '#00005b', 4) + txt('Ae', 460, y + 23, 10.5, '#9999ff', 700, meio) : ret(450, y + 9, 20, 20, PR.alto, 4) + linha(`M455 ${y + 15}h10M455 ${y + 19}h10M455 ${y + 23}h6`, PR.tx, 1.4)) + txt(sono > .5 ? 'Dormindo' : m, 480, y + 16, 11, '#e4e4e4', 500) + ret(480, y + 24, 136, 5, PR.alto, 2.5) + ret(480, y + 24, mix([96, 74, 122][i], 12, sono), 5, sono ? VERM : PR.dest, 2.5), 1 - sono * .4); });
    const ruim = !com && t > 1.3 && t < 5.6, passo = ruim ? 1.3 + Math.floor((t - 1.3) / .72) * .52 : com || t <= 1.3 ? t : 1.3 + 4.3 * .72 + (t - 5.6), ag = 16 + passo * 66;
    s += linhaDoTempo('m', 0, 173, 640, 187, { agora: passo, pps: 66, faixas: [['V2', 32, { alvo: false }], ['V1', 48], ['A1', 45]], agulha: ag, clipes: (y) => clip(210, y.V2, 120, 31, 'Título', COR.titulo) + clip(420, y.V2, 150, 31, 'coelho.png', COR.imagem, { foto: FCOELHO }) + clip(142, y.V1, 210, 47, 'vórtice.mp4', COR.video, { foto: foto('', 'vortice') }) + clip(353, y.V1, 287, 47, 'neon.mp4', COR.video, { foto: foto('') }) + clip(142, y.A1, 498, 44, 'música.wav', COR.som, { som: 2 }) }).s;
    return s + g(pilula('Um programa limpou a RAM', 212, 95, '#fff', '#111'), vai(t, .85, 1.05) * (1 - vai(t, 2.1, 2.4))) + (ruim && t > 2.4 ? balao('Engasgando', 142 + ag, 196, false, vai(t, 2.4, 2.6)) : '') + (com ? balao('Segue tocando', 142 + ag, 196, true, vai(t, 2.4, 2.6) * (1 - vai(t, 4.6, 4.9))) : '');
  }

  // ------------------------------------------------------------ Timeline leve
  function leve(t, com) {
    const mao = 1.9, fimT = com ? 2 : 4.1, gira = lim((t - .4) / (mao - .4)), pas = com ? 36 : 9, anda = Math.floor(lim((t - .4) / (fimT - .4)) * pas) / pas, corre = t > .4 && t < fimT, dx = anda * 900, roda = gira > 0 && gira < 1, X = 112, x0 = X + CAB;
    let s = ret(0, 0, 640, 360, '#000') + ret(0, 0, 108, 360, PR.painel) + ret(24, 84, 60, 100, '#2c2c2c', 30, 'stroke="#777" stroke-width="2"') + linha('M54 84V102M54 136V144M24 144H84', '#777', 2) + ret(47, 102, 14, 34, '#0c0c0d', 7);
    for (let i = 0; i < 4; i++) { const y = 99 + ((i * 10 + gira * 150) % 40); if (y > 103 && y < 132) s += ret(49, y, 10, 3, roda ? (com ? ROSA : '#fff') : '#777', 1.5); }
    s += txt(roda ? 'Girando' : gira ? 'Parou' : 'Sua mão', 54, 214, 13, '#fff', 600, meio);
    const fila = com ? 0 : Math.round(Math.max(0, gira - anda) * 14); for (let i = 0; i < 7; i++) s += bola(27 + i * 9, 244, 3, i < fila ? '#fff' : '#3a3a3a'); s += txt(com ? 'Sem fila' : 'Giros na fila', 54, 264, 11, PR.tx, 400, meio);
    const MIDIA = [['ondas.mp4', foto('', 'ondas')], ['coelho.png', FCOELHO], ['raios.mp4', foto('', 'raios')], ['neon.mp4', foto('')], ['vórtice.mp4', foto('', 'vortice')]], fila2 = (y, h, sem, cor, extra) => { let r = ''; for (let i = 0, x = x0 - sem * 37; x - dx < 640; i++) { const w = 58 + (i * 53 + sem * 31) % 96; if (x - dx + w > x0) r += extra ? extra(x - dx, w, i) : clip(x - dx, y, w, h, MIDIA[(i * 2 + sem) % 5][0], cor[(i * 2 + sem) % cor.length], { foto: MIDIA[(i * 2 + sem) % 5][1] }); x += w + 1 + (sem === 1 && i % 2 ? 40 : 0); } return r; };
    s += linhaDoTempo('l', X, 0, 640 - X, 360, { agora: 3, t0: dx / 40, pps: 40, faixas: [['V3', 44, { alvo: false }], ['V2', 56, { alvo: false }], ['V1', 62], ['A1', 62], ['A2', 62]], agulha: 120 - dx, clipes: (y) => fila2(y.V3, 43, 1, [COR.titulo, COR.imagem]) + fila2(y.V2, 55, 2, [COR.imagem, COR.video, COR.nest]) + fila2(y.V1, 61, 3, [COR.video]) + fila2(y.A1, 61, 3, 0, (x, w, i) => clip(x, y.A1, w, 61, '', COR.som, { som: 1 + i % 4 })) + `<g transform="translate(${n(-(dx % 300))} 0)">${[0, 1, 2].map((i) => clip(x0 + i * 300, y.A2, 300, 61, '', COR.som, { som: 6 })).join('')}</g>` }).s;
    const atraso = corre && gira >= 1, parou = t >= fimT;
    return s + mouse(420, 200, t) + (atraso || parou ? pilula(atraso ? 'Ainda andando sozinha' : com ? 'Parou junto com a mão' : 'Só agora parou', 447, 336, atraso ? '#fff' : com ? VERM : '#4a4a4a', atraso ? '#111' : '#fff') : '');
  }

  // ------------------------------------------------------------ Parenting
  function parenting(t, com) {
    const ini = com ? 3 : .7, q = Math.max(0, t - ini), forca = vai(q, 0, .5), a = Math.sin(q * 2.1) * forca, px = 160 + a * 74, py = 130 - Math.abs(Math.sin(q * 4.2)) * 20 * forca, rot = a * 16, preso = com && t > 2.4, MW = 318, X = MW + 5, W = 640 - X, TY = 201;
    const pose = `translate(${n(px)} ${n(py)}) rotate(${n(rot)})`;
    let s = ret(0, 0, 640, 360, '#000') + monitor(0, 0, MW, 196, filme(t) + g(corpo(), 1, pose) + g(coroa(), 1, preso ? pose : 'translate(160 130)'), 1 + q * .4);
    // O gráfico das Curvas, com a linha Parent embaixo da barra dele.
    s += ret(X, 0, W, 196, PR.painel) + txt('Effect Controls', X + 10, 15, 11, '#fff', 500) + linha(`M${X + 10} 20h78`, PR.tx, 1.2) + ret(X + 8, 27, W - 16, 18, PR.alto, 3) + txt('Sequence 01 - coroa.png', X + 16, 40, 10.5, '#fff');
    const kx = X + 64, ky = 93, dedo = passeio(t, [[0, 600, 330], [.8, kx, ky], [1.1, kx, ky], [2.2, 300, TY + TOPO + 70], [2.7, 300, TY + TOPO + 70], [3.2, 330, 350]]), puxa = com && t > 1 && t < 2.4;
    if (com) {
      s += ret(X + 8, 53, 92, 18, PR.campo, 3, `stroke="${PR.linha}"`) + txt(preso ? 'Transform' : 'Position', X + 16, 66, 10.5, '#fff') + seta(X + 88, 62, true, PR.tx) + ret(X + 108, 53, 44, 18, PR.alto, 3) + txt('Valor', X + 130, 66, 10.5, '#fff', 500, meio) + txt('Velocidade', X + 162, 66, 10.5, PR.fraco) + ret(X, 77, W, 1, PR.linha);
      s += ret(X + 4, 80, W - 8, 26, preso ? '#4a1719' : 'none', 5, `stroke="${VERM}" stroke-width="1.500"`) + txt('Parent', X + 14, 97, 11, '#fff', 600) + bola(kx, ky, 5.5, 'none', `stroke="${VERM}" stroke-width="2"`) + bola(kx, ky, 2, VERM) + ret(X + 82, 84, W - 96, 18, PR.campo, 3, `stroke="${PR.linha}"`) + txt(preso ? 'coelho.png' : 'Nenhum', X + 91, 97, 10.8, preso ? '#fff' : PR.fraco) + seta(X + W - 26, 93, true, PR.tx);
      s += preso ? [0, 1, 2, 3].map((i) => ret(X, 124 + i * 20, W, 1, '#292929')).join('') + linha(`M${X} 156C${X + 60} 156 ${X + 50} 122 ${X + 110} 122S${X + 170} 178 ${X + 220} 178S${X + 270} 140 ${X + W} 140`, VERM, 2) : txt('Crie dois keyframes numa propriedade', X + W / 2, 152, 10.8, PR.fraco, 400, meio);
    } else s += [['Motion'], ['Position', '960  540'], ['Scale', '100,0'], ['Rotation', '0,0'], ['Opacity']].map(([m, v], i) => { const y = 64 + i * LIN; return ret(X, y + 9.5, W, 1, PR.linha) + (v ? seta(X + 24, y, false, PR.tx) + bola(X + 38, y + .5, 4.2, 'none', `stroke="${PR.tx}" stroke-width="1.300"`) + txt(m, X + 48, y + 4, 10.8, PR.tx) + txt(v, X + 130, y + 4, 10.8, PR.dest) : seta(X + 12, y, true, PR.tx) + fx(X + 22, y + 4, PR.tx) + txt(m, X + 37, y + 4, 10.8, '#e4e4e4')); }).join('');
    const mira = com && t > 1.9;
    s += linhaDoTempo('p', 0, TY, 640, 360 - TY, { agora: 1 + q * .4, pps: 80, faixas: [['V3', 50], ['V2', 50], ['V1', 50]], agulha: 40 + q * 32, clipes: (y) => clip(152, y.V3, 400, 49, 'coroa.png', COR.imagem, { sel: true, foto: FCOROA }) + clip(152, y.V2, 440, 49, 'coelho.png', mira ? '#7a1c1e' : COR.imagem, { foto: FCOELHO }) + clip(142, y.V1, 498, 49, 'neon.mp4', COR.video, { foto: foto('') }) }).s;
    if (puxa) s += linha(`M${kx} ${ky}C${kx - 10} ${ky + 90} ${n(dedo[0] + 90)} ${n(dedo[1] + 6)} ${n(dedo[0])} ${n(dedo[1])}`, VERM, 3.2) + bola(...dedo, 5, VERM);
    s += com ? g(mouse(...dedo, t, [1, 2.4], puxa), 1 - vai(t, 3.2, 3.5)) : '';
    return s + balao(com ? 'A coroa vai junto' : 'A coroa ficou para trás', MW / 2 + 22, 176, com, vai(q, .5, .8));
  }

  // ------------------------------------------------------------ textos
  const MODS = {
    'premiere-pro-theme': { cena: tema, dura: [2.6, 7.6], fala: 'Troca as cores do Premiere inteiro: painéis, timeline, menus e barra de título.', sem: 'Cinza com azul, e a barra de cima clara', com: 'Uma paleta pronta ou a sua, em tudo',
      passos: ['Ligue o Tema no painel PrimeMod', 'Escolha uma paleta', 'Quer outra cor? Monte a sua, cor por cor'] },
    'premiere-curvas': { cena: curvas, dura: [4.4, 8], fala: 'Põe um gráfico grande no Effect Controls, para você desenhar o ritmo do movimento.', sem: 'Só os pontos: o ritmo do movimento não aparece', com: 'Você puxa as alças e vê o ritmo mudar',
      passos: ['Selecione um clipe com keyframes', 'No Effect Controls, clique no botão de curva ou aperte F1', 'Puxe as alças. Ctrl+Z desfaz uma mudança por vez'] },
    'premiere-arrastar-faixas': { cena: faixas, dura: [5.8, 4.4], fala: 'Liga e desliga os botões de várias faixas com um arraste só.', sem: 'Um clique para cada faixa', com: 'Aperte no primeiro e puxe até o último',
      passos: ['Aperte o botão de uma faixa e segure', 'Puxe pela coluna: as outras ficam iguais à primeira', 'Vale para olho, cadeado, faixa alvo, sync, M e S'] },
    'premiere-aninhar': { cena: aninhar, dura: [6.2, 7.4], fala: 'Dá ao Nest a escolha do Pré-compor do After: o que fica no clipe e o que vai para dentro.', sem: 'Movimento, efeitos e keyframes vão para dentro do nest', com: 'Eles continuam no clipe, prontos para ajustar',
      passos: ['Botão direito no clipe e Nest, como sempre', 'Escolha deixar os atributos no clipe ou mover tudo', 'Confirme no OK'] },
    'premiere-duplicar-sequencia': { cena: duplicar, dura: [4.4, 6.6], fala: 'Faz uma cópia independente de um nest, sem sair da timeline.', sem: 'Mexer em um nest muda todos os iguais', com: 'Só a cópia muda; o original fica como estava',
      passos: ['Botão direito em um nest e Duplicar nest', 'O clipe fica no lugar, com efeitos e keyframes', 'Para a sequência aberta, use o menu do painel da timeline'] },
    'premiere-desfazer-nest': { cena: desfazerNest, dura: [3, 6.6], fala: 'Devolve os clipes de um nest para a timeline, com a animação junto.', sem: 'Os clipes ficam fechados dentro do nest', com: 'Eles voltam para a timeline, e o vídeo continua igual',
      passos: ['Botão direito em um nest e Desfazer nest', 'Os clipes entram no lugar dele, com movimento, efeitos e volume', 'O nest continua no projeto. Ctrl+Z traz ele de volta'] },
    'premiere-timeline-leve': { cena: leve, dura: [5.4, 4], fala: 'Corta trabalho repetido quando você rola ou dá zoom em sequências pesadas.', sem: 'Os giros fazem fila e a timeline continua sozinha', com: 'Ela para junto com a sua mão, no mesmo lugar',
      passos: ['Ligue o mod e role a timeline como sempre', 'A distância é a mesma, só some a espera', 'A reprodução do vídeo não muda'] },
    'premiere-memoria-leve': { cena: memoria, dura: [6.6, 5.6], fala: 'Mantém a RAM com quem está sendo usado.', sem: 'Um limpador esvazia o Premiere e ele volta engasgando', com: 'A memória volta na hora, e o que está parado adormece',
      passos: ['Ligue e esqueça: não há nada para clicar', 'Painéis parados acordam sozinhos quando você usa', 'Não aumenta a RAM do PC nem fecha programas'] },
    parenting: { cena: parenting, dura: [4.8, 8], nome: 'Parenting', icone: 'elo', fala: 'Um clipe segue o movimento de outro, como no After.', sem: 'O pai anda e o outro fica para trás', com: 'Puxe a corda até o pai e ele vai junto',
      passos: ['Instale o Gravador do Parenting e ligue Curvas', 'No gráfico, puxe a corda da linha Parent até o clipe pai', 'Soltar desfaz a ligação'] },
  };
  const quadro = (id, t, com) => MODS[id].cena(Math.max(0, t), !!com);

  // ------------------------------------------------------------ quem toca
  // Mostra "sem" e "com" em sequência e recomeça. Só gasta processador com a aba à vista e fora da pausa.
  function tocador(svg, avisa) {
    let id = '', com = false, t = 0, antes = 0, pedido = 0, ultimo = '', tela = null, pausado = matchMedia('(prefers-reduced-motion: reduce)').matches, aVista = false;
    const pinta = () => { if (!id) return; const q = quadro(id, t, com); if (!tela) { svg.innerHTML = IMAGENS + '<g></g>'; tela = svg.lastElementChild; } if (q !== ultimo) tela.innerHTML = ultimo = q; avisa({ com, pausado, p: t / MODS[id].dura[+com] }); };
    function passa(agora) {
      pedido = 0; if (!aVista || pausado || !id) return;
      if (agora - antes < 15) { pedido = requestAnimationFrame(passa); return; }  // monitor de 144 Hz não precisa de 144 desenhos
      t += Math.min(.1, (agora - antes) / 1000); antes = agora;
      if (t >= MODS[id].dura[+com]) { com = !com; t = 0; svg.classList.remove('entra'); void svg.getBoundingClientRect(); svg.classList.add('entra'); }
      pinta(); pedido = requestAnimationFrame(passa);
    }
    function segue() { if (!pedido && aVista && !pausado && id) { antes = performance.now(); pedido = requestAnimationFrame(passa); } }
    return {
      abrir(novo) { id = novo; com = pausado; t = pausado ? MODS[id].dura[1] - .05 : 0; pinta(); segue(); },
      lado(c) { com = c; t = pausado ? MODS[id].dura[+c] - .05 : 0; pinta(); segue(); },
      pausar() { pausado = !pausado; if (!pausado && t >= MODS[id].dura[+com] - .06) t = 0; pinta(); segue(); },
      ver(sim) { aVista = sim; segue(); },
      ir(c, quando) { pausado = true; com = c; t = quando; pinta(); },
    };
  }
  // O painel da extensão usa este mesmo arquivo (js/demo) e desenha as opções com estas peças (js/explica.js).
  // As outras cenas do app estão em cenas.js, as mesmas dos GIFs do README; cenas-app.js as põe em MODS.
  const PECAS = { largo, cabe, VERM, ROSA, PR, COR, lim, mix, vai, solto, passeio, n, ret, bola, txt, linha, g, losango, seta, agulha, mouse, pilula, menu, curva, meio, fim, balao, clip, linhaDoTempo, monitor, controles, solta, ferramentas, mao, corpo, coroa, filme, foto, fundo, recortada, FCOELHO, FCOROA, CAB, TOPO, COL, LIN, onda, codigo };
  const api = { MODS, IMAGENS, PECAS, quadro, tocador, L, A };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.Demo = api;
})(typeof window !== 'undefined' ? window : globalThis);

// Cenas dos GIFs do README e da aba "O que muda" do app (cópia em primemod-app/src/cenas.js), em 640 x 360. No painel a mesma
// função é um desenho menor e mais simples (js/explica.js).
// Cada uma: { f(t, com), dura: [sem, com] }, sempre igual para o mesmo instante. O nome é o do GIF.
'use strict';
globalThis.Cenas = (() => {
  const { VERM, ROSA, PR, COR, lim, mix, vai, solto, passeio, n, ret, bola, txt, linha, g, mouse, menu, clip, linhaDoTempo, monitor, controles, pilula, balao, mao, ferramentas, solta, corpo, coroa, filme, foto, fundo, recortada, FCOELHO, FCOROA, CAB, TOPO, COL, onda, codigo, meio } = Demo.PECAS;
  const L = 640, A = 360, FX = 28, X0 = FX + CAB, tela = ret(0, 0, L, A, '#000'), some = (t, a, b) => vai(t, a, a + .18) * (1 - vai(t, b - .18, b));
  const boneco = (x, y, k = 1, r = 0, d = corpo()) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(k)})">${d}</g>`;
  const TITULO = recortada('<text x="32" y="23" font-size="14" font-weight="800" fill="#fff" text-anchor="middle">Aa</text>');
  // A onda estica com o zoom, em vez de ser sorteada de novo a cada largura.
  const som = (x, y, w, h, nome = 'música.wav', cor = COR.som, tinta = COR.onda) => ret(x, y, w, h, cor, 2.5, 'stroke="#111" stroke-width=".8"') + `<path transform="translate(${n(x)} ${n(y + h * .36)}) scale(${n(w / 600)} 1)" d="${onda(600, Math.round(h * .62), 5)}" fill="${tinta}"/>` + linha(`M${n(x)} ${n(y + h * .52)}H${n(x + w)}`, '#e9f3df', .8) + txt(nome, x + 6, y + 12, 10.5, '#fff');
  // [faixa, começo, duração, nome, cor, miniatura], em segundos.
  const SEQ = [['V2', 1, 3, 'coelho.png', COR.imagem, FCOELHO], ['V2', 6, 2.4, 'Título', COR.titulo, TITULO], ['V2', 10, 3, 'coroa.png', COR.imagem, FCOROA], ['V1', 0, 3.5, 'neon.mp4', COR.video, foto('')], ['V1', 3.5, 2.5, 'raios.mp4', COR.video, foto('', 'raios')], ['V1', 6, 4, 'ondas.mp4', COR.video, foto('', 'ondas')], ['V1', 10, 4, 'vórtice.mp4', COR.video, foto('', 'vortice')]];
  // A timeline ocupando o painel de y até embaixo. z: pontos por segundo; de: o tempo na borda esquerda.
  function tempo(z, de, ag, o = {}) {
    const y = o.y || 0, X = (s) => X0 + (s - de) * z, seq = o.seq || SEQ, passo = [.2, .5, 1, 2, 5, 10].find((p) => p * z > 74) || 20;
    return ret(0, y, L, A - y, '#000') + ferramentas(0, y, A - y) + linhaDoTempo('c', FX, y, L - FX, A - y, { agora: ag == null ? 0 : ag, t0: de, pps: z, passo, faixas: o.faixas || [['V3', 42, { alvo: false }], ['V2', 62, { alvo: false }], ['V1', 62], ['A1', 56], ['A2', 40]], agulha: ag == null ? null : (ag - de) * z, clipes: (Y) =>
      seq.map(([f, a, d, nome, cor, im, cs]) => { const x = X(a), w = d * z - 1, h = (o.alt || { V1: 62, V2: 62, V3: 42 })[f] - 1; return x > L || x + w < X0 ? '' : clip(x, Y[f], w, h, nome, cor, { foto: im, sel: cs || o.sel === nome }); }).join('') + (Y.A1 && o.som !== false ? som(X(0), Y.A1, 14 * z, (o.altSom || 56) - 1) : '') + (o.mais ? o.mais(Y, X) : '') }).s;
  }

  // ------------------------------------------------------------ rolagem e zoom
  const EASE = (u) => { u = lim(u); return u * u * (3 - 2 * u); };
  function suave(t, com) {
    const anda = (ini) => { let r = 0; for (let i = 0; i < 4; i++) { const u = (t - ini - i * .34) / (com ? .5 : .001); r += com ? EASE(u) : u > 0 ? 1 : 0; } return r; };
    const rola = anda(.5), zoom = anda(2.7), z = 58 * 1.15 ** zoom, M = 230, de = rola * .55 + M / 58 - M / z, gira = lim((t - .5) / 1.36) + lim((t - 2.7) / 1.36), mexe = (t > .45 && t < 1.9) || (t > 2.65 && t < 4.1);
    return tela + tempo(z, de, 5) + mouse(X0 + M, 150, t) + mao(330, 296, t < 2.4 ? 'Rolando a timeline' : 'Dando zoom', { gira: gira * 4, aceso: mexe });
  }
  function zoom(t, com) {
    const M = 256, mx = passeio(t, [[0, 560, 330], [.6, X0 + M, 160]]), gira = vai(t, .8, 2.5), alt = com ? vai(t, 3.3, 4.7) : 0, z0 = 42, z = com ? z0 * mix(1, 2.7, gira) : z0, alvo = M / z0, de = com ? alvo - M / z + alt * 2.6 : gira * 3;
    const guia = com && t > .6 && t < 2.9 ? g(linha(`M${X0 + M} ${TOPO}V285`, '#fff', 1.2, 'stroke-dasharray="4 4"'), .7 * some(t, .6, 2.9)) : '';
    return tela + tempo(z, de, com ? 5 : 5) + guia + mouse(...mx, t) + mao(330, 296, !com ? 'Girar a roda só anda' : t < 3 ? 'Girar a roda dá zoom no mouse' : 'Anda pela timeline', { gira: (gira + alt) * 4, aceso: (t > .8 && t < 2.5) || (alt > 0 && alt < 1), tecla: com && t >= 3 ? 'Alt' : '' });
  }
  function meioBotao(t, com) {
    const p = vai(t, .9, 2.5), dx = 250 * p, preso = t > .8 && t < 2.6, x = 520 - dx, pega = passeio(t, [[0, 600, 330], [.7, 520, 150]]), y = 150 + 6 * Math.sin(p * Math.PI);
    return tela + tempo(58, com ? dx / 58 : 0, 7) + (com && preso ? linha(`M520 150H${n(x + 16)}`, '#fff', 1.6, 'stroke-dasharray="5 5" opacity=".7"') : '') + mouse(...(t < .8 ? pega : [x, y]), t, com ? [.8] : [], com && preso) + mao(330, 296, com ? 'Segure o meio e puxe a timeline' : 'O botão do meio não faz nada', { preso });
  }
  function clique(t, com) {
    const X = 486, foi = t > 1.2, ag = com ? mix(2, (X - X0) / 42, vai(t, 1.2, 1.32, solto)) : 2;
    return tela + tempo(42, 0, ag, { sel: foi ? 'ondas.mp4' : '' }) + (com ? '' : foi ? balao('A agulha ficou aqui', X0 + 84, 306, false, vai(t, 1.6, 1.8)) : '') + mouse(...passeio(t, [[0, 590, 330], [1.05, X, 195], [2.1, X, 195], [3, 520, 300]]), t, [1.2]) + (com ? balao('A agulha veio junto', X, 306, true, vai(t, 1.6, 1.8)) : '');
  }
  function porQuadro(t, com) {
    const gira = lim((t - .8) / 2.1), q = com ? Math.floor(gira * 8 + .001) : 0, seg = 4 + q / 24 + .004, u = q / 8;
    let s = tela + monitor(0, 0, 420, 254, `${filme(q / 15)}${boneco(70 + u * 180, 132 - Math.sin(u * Math.PI) * 34, .9, u * 14)}`, seg) + ret(424, 0, 216, 254, PR.painel) + txt('Quadro', 532, 92, 13, PR.tx, 500, meio) + txt(String(q + 1), 532, 156, 64, com && q ? ROSA : '#fff', 700, meio);
    for (let i = 0; i <= 8; i++) s += ret(446 + i * 19.4, 184, 16, 11, i === q ? VERM : i < q ? '#5a2022' : '#333', 2);
    // A mesma agulha, com a timeline bem de perto: cada risco é um quadro.
    s += ret(0, 258, L, 102, PR.painel) + ret(0, 296, L, 44, COR.video) + `<svg x="4" y="300" width="64" height="36" viewBox="0 0 64 36">${foto('')}</svg>` + txt('neon.mp4', 76, 322, 11, '#fff');
    for (let i = 0; i < 32; i++) s += linha(`M${20 + i * 20} 294v${i % 6 ? -6 : -12}`, i % 6 ? '#6a6a6a' : '#a8a8a8', 1) + (i % 6 ? '' : txt(codigo(4.004 + (i - 6) / 24), 20 + i * 20, 276, 9.5, PR.tx, 400, meio));
    s += Demo.PECAS.agulha(140 + q * 20, 290, 340);
    return s + mouse(...passeio(t, [[0, 330, 230], [.6, 262, 120]]), t) + mao(494, 294, com ? 'Um quadro por giro' : 'O vídeo não anda', { gira: gira * 4, aceso: gira > 0 && gira < 1, tecla: 'Shift' });
  }
  // Monitor em cima e timeline embaixo: onde o que importa é o vídeo.
  const ALTO = 196, BAIXO = { y: 200, faixas: [['V2', 34, { alvo: false }], ['V1', 34], ['A1', 30]], alt: { V2: 34, V1: 34 }, altSom: 30 };
  const lateral = (texto, sub, com) => ret(0, 0, 146, ALTO, PR.painel) + txt(texto, 73, 96, 21, com ? ROSA : '#fff', 700, meio) + txt(sub, 73, 118, 11.5, PR.tx, 400, meio);
  function tocar(t, com) {
    const X = 470, z = 42, foi = t > 1.4, onde = (X - X0) / z, ag = !foi ? 1 + t * .9 : onde + (com ? (t - 1.4) * .9 : 0), anda = foi && !com ? 1.4 : t, b = Math.sin(anda * 4);
    const est = foi && !com ? 'Parou' : 'Tocando', ic = foi && !com ? ret(60, 44, 9, 26, '#fff', 2) + ret(76, 44, 9, 26, '#fff', 2) : `<path d="M62 42l25 15-25 15Z" fill="${foi ? ROSA : '#fff'}"/>`;
    return tela + lateral(est, foi ? (com ? 'do ponto clicado' : 'por causa do clique') : 'você deu play', foi && com) + ic + monitor(150, 0, 490, ALTO, filme(anda) + boneco(160 + b * 60, 130 - Math.abs(Math.cos(anda * 4)) * 16, .95, b * 8), ag) + tempo(z, 0, ag, BAIXO) + mouse(...passeio(t, [[0, 590, 180], [1.25, X, 318], [2.2, X, 318], [3, 600, 262]]), t, [1.4]);
  }

  // ------------------------------------------------------------ solo
  function solo(t, com) {
    const ligado = com && t > 1.2 && t < 3.3, alt = 66, W = 412, Y = (i) => TOPO + alt * (i + .5), cl = com ? [1.2, 3.3] : [1, 2, 3.5, 4.4];
    const fora = [0, 1, 2].map((i) => (com ? ligado && i !== 1 : i === 0 ? t > 1 && t < 3.5 : i === 2 ? t > 2 && t < 4.4 : false)), est = (i) => ({ olho: !fora[i], alvo: i === 2, solo: com ? ligado && i === 1 : null }), sobra = (i, d) => (fora[i] ? '' : d);
    let s = tela + linhaDoTempo('s', 0, 0, W, A, { agora: 2.4, pps: 46, faixas: [['V3', alt, est(0)], ['V2', alt, est(1)], ['V1', alt, est(2)], ['A1', 60], ['A2', 34]], agulha: 112, clipes: (y) =>
      g(clip(172, y.V3, 170, alt - 1, 'Título', COR.titulo, { foto: TITULO }), fora[0] ? .38 : 1) + clip(158, y.V2, 230, alt - 1, 'coelho.png', COR.imagem, { foto: FCOELHO }) + g(clip(142, y.V1, 270, alt - 1, 'neon.mp4', COR.video, { foto: foto('') }), fora[2] ? .38 : 1) + som(142, y.A1, 330, 59) }).s;
    s += monitor(416, 0, 224, 192, '<rect width="320" height="180" fill="#000"/>' + sobra(2, filme(t)) + boneco(214, 126, .95) + sobra(0, txt('MEU', 30, 86, 34, '#fff', 800) + txt('VÍDEO', 30, 120, 34, '#fff', 800)), 2.4) + ret(416, 196, 224, 164, PR.painel);
    const feitos = cl.filter((q) => t > q).length, so = fora[0] && fora[2];
    s += txt(feitos, 528, 276, 62, com && feitos ? ROSA : '#fff', 700, meio) + txt(feitos === 1 ? 'clique' : 'cliques', 528, 298, 13, PR.tx, 500, meio) + txt(so ? 'só o coelho aparece' : feitos === cl.length ? 'tudo de volta' : '', 528, 326, 13, '#fff', 600, meio);
    const S = COL[4], O = COL[3];
    return s + mouse(...passeio(t, com ? [[0, 300, 330], [1.05, S + 1, Y(1) + 1], [3.4, S + 1, Y(1) + 1], [4.2, 230, 320]] : [[0, 300, 330], [.9, O + 1, Y(0)], [1.2, O + 1, Y(0)], [1.9, O + 1, Y(2)], [2.6, O + 1, Y(2)], [3.4, O + 1, Y(0)], [3.6, O + 1, Y(0)], [4.3, O + 1, Y(2)]]), t, cl);
  }

  // ------------------------------------------------------------ Expressões
  // Alt + clique no cronômetro, o texto, e os keyframes: os da pessoa normais, os da expressão meio transparentes.
  function expressoes(t, com) {
    const W = 200, K = 150, seg = 34, lin = Demo.PECAS.LIN, yp = 76 + lin, XK = (q) => W + 8 + q * seg, fala = 'wiggle(3, 20)', letras = Math.floor(lim((t - 1.5) / 1) * fala.length), vale = com && t > 3;
    const k2 = com ? mix(2, 3.2, vai(t, 5.4, 6.2)) : 2, refez = vai(t, 6.3, 6.5), q = vale ? (t - 3) % 4 : com ? 0 : lim(t / 2) * 4, fim2 = vale && t < 6.3 ? 2 : k2;
    const treme = vale ? 1 : 0, px = mix(80, 235, EASE(lim((q - .4) / (fim2 - .4)))) + treme * 13 * Math.sin(q * 17) * Math.cos(q * 7), py = 126 + treme * 10 * Math.sin(q * 13 + 1);
    const chave = (x, op) => g(Demo.PECAS.losango(x, yp, 5, '#d0d0d0'), op);
    let s = tela + controles(0, 0, W + K, ALTO, 'Sequence 01 - coelho.png', [['Motion'], ['Position', '', false], ['Scale', '', false], ['Rotation', '', false], ['Opacity'], ['Opacity', '', false]]) + ret(W, 25, K - 8, ALTO - 25, PR.painel) + ret(W, 25, K - 8, 17, COR.imagem) + txt('coelho.png', W + 6, 37.5, 10.5, '#fff') + ret(W, 25, 1, ALTO - 25, PR.linha);
    s += ret(26, yp - 9, W - 28, 18, PR.painel) + bola(38, yp + .5, 4.2, 'none', `stroke="${VERM}" stroke-width="1.300"`) + linha(`M38 ${yp + .5}l2-2M36.5 ${yp - 5.5}h3`, VERM, 1.2) + txt('Position', 48, yp + 4, 10.8, PR.tx) + txt(`${(px * 6).toFixed(0)}  ${(py * 4.3).toFixed(0)}`, 108, yp + 4, 10.8, PR.dest);
    for (const [i, v] of ['100,0', '0,0', null, '100 %'].entries()) if (v) s += txt(v, 108, yp + (i + 1) * lin + 4, 10.8, PR.dest);
    if (vale) { s += txt('=', 5, yp + 5, 15, VERM, 800); for (let i = 0; i < 26; i++) { const x = XK(.02 + i * .152); if (Math.abs(x - XK(.4)) > 9 && Math.abs(x - XK(k2)) > 9) s += chave(x, .3 * vai(t, 3, 3.2)); } }
    s += chave(XK(.4), 1) + chave(XK(k2), 1) + linha(`M${n(XK(q))} 25V${ALTO}`, VERM, 1.2);
    s += monitor(W + K + 4, 0, 640 - W - K - 4, ALTO, fundo('neon') + boneco(px, py), q) + tempo(42, 0, 1 + q * .75, { ...BAIXO, sel: 'coelho.png' });
    if (!com) return s + balao(q < 2 ? 'Anda uma vez' : 'E para', 497, 150, false, vai(t, .1, .3));
    const ab = some(t, 1.15, 3.05), cy = yp + 13;
    s += g(solta(ret(26, cy, 230, 74, '#232326', 6, 'stroke="#777"'), 5, 10, .6) + ret(36, cy + 10, 210, 26, '#0c0c0d', 4, 'stroke="#666"') + txt(fala.slice(0, letras) + (t < 2.7 ? '|' : ''), 44, cy + 28, 14, '#fff') + txt('Prontas', 40, cy + 57, 11.5, PR.tx, 500) + ret(182, cy + 43, 64, 22, VERM, 4) + txt('Aplicar', 214, cy + 58, 11.5, '#fff', 600, meio), ab);
    s += g(mouse(...passeio(t, [[0, 150, 300], [.8, 38, yp + 1], [2.45, 38, yp + 1], [2.8, 214, cy + 55], [4.4, 214, cy + 55], [5.2, XK(2), yp + 1], [5.4, XK(2), yp + 1], [6.2, XK(3.2), yp + 1], [7, 330, 170]]), t, [1, 2.95, 5.35], t > 5.35 && t < 6.2), 1);
    const legenda = t < 1.3 ? ['Alt + clique no cronômetro', 0, 1.3] : t < 3 ? ['Escreva a expressão', 1.3, 3] : t < 5.2 ? ['Os da expressão ficam transparentes', 3, 5.2] : ['Mude o seu, e ela se refaz', 5.2, 99];
    return s + balao(legenda[0], 497, 150, true, some(t, legenda[1], legenda[2]) );
  }

  // ------------------------------------------------------------ Null e ajuste
  const TRES = [['V3', 1, 4, 'coroa.png', COR.imagem, FCOROA], ['V2', 1, 4, 'coelho.png', COR.imagem, FCOELHO], ['V1', 0, 10, 'neon.mp4', COR.video, foto('')]], FTRES = [['V4', 28, { alvo: false }], ['V3', 28, { alvo: false }], ['V2', 28, { alvo: false }], ['V1', 17]], ATRES = { V4: 28, V3: 28, V2: 28, V1: 17 };
  function nulo(t, com) {
    const cria = com ? vai(t, 2.6, 2.85) : 0, a = com ? lim((t - 3.9) / 2.2) : lim((t - .6) / 1.6), dx = Math.sin(a * 6.28) * 56, r = com ? Math.sin(a * 6.28) * 15 : 0;
    const cena = com ? `<g transform="translate(${n(160 + dx)} 96) rotate(${n(r)})">${boneco(0, 36)}${boneco(0, 36, 1, 0, coroa())}${cria ? g(ret(-52, -66, 104, 124, 'none', 0, `stroke="${ROSA}" stroke-width="2.500" stroke-dasharray="7 5"`) + linha('M-9 0h18M0-9v18', ROSA, 2.5), cria) : ''}</g>` : boneco(160 + dx, 132) + boneco(160, 132, 1, 0, coroa());
    const y4 = ALTO + 4 + TOPO, sel = com && t < 2.6, o = { y: 200, faixas: FTRES, alt: ATRES, som: false, seq: TRES.map((c, i) => [...c, i < 2 && (sel || (!com && i === 1))]), mais: (Y, X) => (cria ? g(clip(X(1), Y.V4, 4 * 42 - 1, 27, 'Null', '#7a1c1e', { sel: true }), cria) + g(linha(`M${X(5) + 6} ${Y.V4 + 14}h9V${Y.V2 + 14}M${X(5) + 15} ${Y.V3 + 14}h-9M${X(5) + 15} ${Y.V2 + 14}h-9`, ROSA, 1.6) + txt('seguem o Null', X(5) + 22, Y.V3 + 18, 11, ROSA, 600), cria) : '') };
    let s = tela + lateral(com ? (cria ? 'Um null' : 'Dois clipes') : 'Um por vez', com ? (cria ? 'move os dois' : 'selecionados') : 'a coroa fica para trás', cria > .5) + monitor(150, 0, 490, ALTO, fundo('neon') + cena, 2) + tempo(42, 0, 2.6, o);
    if (!com) return s;
    const mx = X0 + 100, my = 176;
    s += g(menu(mx, my, 176, ['Nest...', 'Criar null de controle', 'Label', 'Rename...'], 1, t > 1.75 ? 1 : -1), some(t, 1, 2.6));
    return s + (t < 3.6 ? g(mouse(...passeio(t, [[0, 600, 340], [.85, mx, y4 + 42], [1.15, mx, y4 + 42], [1.9, mx + 88, my + 37], [2.7, mx + 88, my + 37], [3.6, 560, 330]]), t, [.95, 2.35]), 1 - vai(t, 3.3, 3.6)) : '');
  }
  function pausa(t) {
    const fora = t > 1.9 && t < 4.2, volta = t > 2.6, passo = fora ? 25 : 6, q = Math.floor(t * passo) / passo, b = Math.sin(q * 3);
    const cena = filme(q) + boneco(160 + b * 74, 130 - Math.abs(Math.cos(q * 3)) * 18, 1, b * 10) + (fora ? '' : ret(0, 0, 320, 180, '#e0701a', 0, 'opacity=".34"') + ret(0, 0, 320, 20, '#000') + ret(0, 160, 320, 20, '#000'));
    const seq = [['V2', 1, 3, 'coelho.png', COR.imagem, FCOELHO], ['V1', 0, 10, 'neon.mp4', COR.video, foto('')]], mx = X0 + 210, my = 176;
    let s = tela + lateral(fora ? 'Leve' : 'Pesado', fora ? 'ajuste pausado' : 'com os efeitos', fora) + monitor(150, 0, 490, ALTO, cena, 2 + t * .4) + tempo(42, 0, 2 + t * .4, { ...BAIXO, faixas: [['V3', 34, { alvo: false }], ['V2', 34, { alvo: false }], ['V1', 34]], alt: { V3: 34, V2: 34, V1: 34 }, som: false, seq, mais: (Y, X) => g(clip(X(.5), Y.V3, 8 * 42, 33, fora ? 'Ajuste (pausada)' : 'Ajuste', fora ? '#3a3a3a' : '#9d62b4', { sel: true }), fora ? .75 : 1) });
    s += g(menu(mx, my, 202, ['Nest...', volta ? 'Religar camadas de ajuste (1)' : 'Pausar camadas de ajuste', 'Label', 'Rename...'], 1, (t > 1.3 && !volta) || t > 3.9 ? 1 : -1), volta ? some(t, 3.25, 4.4) : some(t, .65, 2));
    return s + mouse(...passeio(t, [[0, 560, 330], [.5, mx, 276], [.75, mx, 276], [1.4, mx + 90, my + 37], [2, mx + 90, my + 37], [3, mx, 276], [3.3, mx, 276], [3.95, mx + 90, my + 37], [4.6, mx + 90, my + 37], [5.3, 580, 340]]), t, [.6, 1.8, 3.15, 4.15]);
  }

  // ------------------------------------------------------------ Cor automática
  const TIPO = { video: '#4f78ab', imagem: '#b95abb', texto: '#d04f82', nest: '#3c8f43', ajuste: '#a8a838', audio: '#1f9a6d' }, IGUAL = '#4b5563';
  function cores(t, com) {
    const foi = (i) => (com ? vai(t, 2.6 + i * .15, 2.85 + i * .15) : 0), pinta = (tipo, i) => { const p = foi(i); return p <= 0 ? IGUAL : TIPO[tipo]; };
    const C = [['V3', .4, 3.4, 'Título', 'texto', TITULO], ['V3', 4.4, 4.2, 'Ajuste', 'ajuste', ''], ['V2', 1, 3.6, 'coroa.png', 'imagem', FCOROA], ['V2', 5.2, 4, 'Nest 01', 'nest', FCOELHO], ['V1', 0, 9.6, 'neon.mp4', 'video', foto('')]], sel = com && t < 2.6;
    const mx = 372, my = 142;
    let s = tela + tempo(44, 0, 4, { faixas: [['V3', 58, { alvo: false }], ['V2', 58, { alvo: false }], ['V1', 58], ['A1', 58], ['A2', 30]], alt: { V3: 58, V2: 58, V1: 58 }, som: false, seq: C.map(([f, a, d, nome, tipo, im], i) => [f, a, d, nome, pinta(tipo, i), im, sel]), mais: (Y, X) => som(X(0), Y.A1, 9.6 * 44, 57, 'trilha.wav', pinta('audio', 5), foi(5) ? '#a7efd2' : '#8b95a5') });
    if (!com) return s + balao('Tudo parece a mesma coisa', 380, 334, false, vai(t, .5, .7));
    s += g(menu(mx, my, 158, ['Nest...', 'Colorir por tipo', 'Label', 'Rename...'], 1, t > 1.65 ? 1 : -1), some(t, .9, 2.45));
    const L1 = [['Texto', 'texto'], ['Ajuste', 'ajuste'], ['Imagem', 'imagem'], ['Nest', 'nest'], ['Vídeo', 'video'], ['Áudio', 'audio']], k = vai(t, 3.5, 3.8);
    s += k ? g(solta(ret(186, 318, 438, 32, '#19191c', 16, 'stroke="#3c3c42"')) + L1.map(([a, b], i) => bola(206 + i * 72, 334, 5.5, TIPO[b]) + txt(a, 216 + i * 72, 338.2, 11.5, '#fff', 500)).join(''), k, `translate(0 ${n((1 - k) * 8)})`) : '';
    return s + (t < 3.4 ? g(mouse(...passeio(t, [[0, 590, 340], [.75, mx, my], [1.05, mx, my], [1.8, mx + 76, my + 37], [2.6, mx + 76, my + 37], [3.4, 590, 330]]), t, [.85, 2.25]), 1 - vai(t, 3.1, 3.4)) : '');
  }

  // ------------------------------------------------------------ Minimapa e Miniatura
  // Um minuto de vídeo, cheio: a tela mostra 11 s dele.
  const FIMV = 60, LONGA = []; { const t = [['neon.mp4', 'neon'], ['raios.mp4', 'raios'], ['ondas.mp4', 'ondas'], ['vórtice.mp4', 'vortice']]; let s = 0; for (let i = 0; s < FIMV; i++) { const d = Math.min(FIMV - s, 2.4 + (i * 7 % 5) * .8), [a, b] = t[i % 4]; LONGA.push(['V1', s, d, a, COR.video, foto('', b)]); if (i % 3 !== 1) LONGA.push(['V2', s + .5, d - .7, i % 2 ? 'coroa.png' : 'coelho.png', COR.imagem, i % 2 ? FCOROA : FCOELHO]); if (i % 4 === 2) LONGA.push(['V3', s + .3, d + .6, 'Título', COR.titulo, '']); s += d; } }
  function mapa(t, com) {
    const W = L - X0, z = W / 11, y1 = 3, h1 = 21, X = (s) => X0 + s / FIMV * W, A1 = 41, A2 = 16, p = com ? vai(t, 2.8, 4.4) : 0;
    const ag = com ? (t < 1.4 ? 3 : mix(A1, A2, p)) : 3 + t * .4, desliza = com ? vai(t, 1.4, 1.65) : 0, de = com ? (t < 1.4 ? 0 : mix(mix(0, A1 - 5.5, desliza), A2 - 5.5, p)) : 0;
    let s = tela + tempo(z, de, ag, { seq: LONGA, faixas: [['V3', 46, { alvo: false }], ['V2', 62, { alvo: false }], ['V1', 62], ['A1', 56], ['A2', 38]], alt: { V3: 46, V2: 62, V1: 62 }, som: false, mais: (Y, XX) => som(XX(0), Y.A1, FIMV * z, 55) });
    if (!com) return s + balao('E o resto do vídeo?', 560, 334, false, vai(t, .7, .9));
    s += ret(X0, y1, W, h1, '#2a2a2c', 2) + LONGA.map(([f, a, d, , cor]) => ret(X(a), y1 + 1.5 + { V3: 0, V2: 1, V1: 2 }[f] * 4.8, Math.max(1, d / FIMV * W - .8), 4, cor)).join('') + ret(X0, y1 + 16, W, 3.6, COR.onda, 0, 'opacity=".6"');
    s += ret(X(de), y1 - 1, 11 / FIMV * W, h1 + 2, '#fff', 3, 'fill-opacity=".14" stroke="#fff" stroke-width="1.600"') + ret(X(ag) - 1, y1, 2, h1, PR.dest) + g(ret(X0 - 2, y1 - 2.5, W + 1, h1 + 5, 'none', 4, `stroke="${VERM}" stroke-width="2"`), 1 - vai(t, 1.1, 1.4));
    const ms = t < 2.8 ? passeio(t, [[0, 560, 300], [1.25, X(A1), 14]]) : [X(mix(A1, A2, p)), 14 + 5 * Math.sin(p * Math.PI)], preso = t > 2.7 && t < 4.5;
    return s + mouse(...ms, t, [1.4, 2.7], preso) + balao(t < 1.4 ? 'O vídeo inteiro, aqui em cima' : t < 2.6 ? 'Um clique leva até lá' : 'Ou arraste', 420, 334, true, t < 1.4 ? some(t, .15, 1.4) : t < 2.6 ? some(t, 1.55, 2.6) : vai(t, 2.75, 2.95));
  }
  function miniatura(t, com) {
    const pts = [[1, 300, 190], [3.3, 505, 190]], i = t < 2.7 ? 0 : 1, chega = pts[i][0] + .45, k = com ? vai(t, chega, chega + .16, solto) * (i ? 1 : 1 - vai(t, 2.55, 2.65)) : 0, z = 42, w = 208, h = 117;
    const cena = (s) => (s < 6 ? fundo('neon') + boneco(110 + s * 14, 130, 1, -6) : fundo('ondas') + boneco(170, 132, 1.05, 8) + boneco(170, 132, 1.05, 8, coroa())), sg = (pts[i][1] - X0) / z, cx = Math.min(L - w - 8, Math.max(X0, pts[i][1] - w / 2)), cy = 190 - h - 58;
    const ag = com ? 1 : mix(1, sg, i ? 1 : 0) + 0;
    let s = tela + tempo(z, 0, 1);
// O clipe embaixo do mouse, na V1: nome, começo, último quadro e duração, como o mod escreve.
    const [, ini, dur, nome] = SEQ.find(([f, a, d]) => f === 'V1' && sg >= a && sg < a + d), de = codigo(ini), ate = codigo(ini + dur - .02), dura = codigo(dur), R = 11, B = 4, y2 = cy + h;
    if (k) s += g(solta(ret(cx - B, cy - B, w + 2 * B, h + 2 * B + 34, '#18181b', R + B), 10, 14, .7) + `<clipPath id="mini"><rect x="${n(cx)}" y="${n(cy)}" width="${w}" height="${h}" rx="${R}"/></clipPath><g clip-path="url(#mini)"><svg x="${n(cx)}" y="${n(cy)}" width="${w}" height="${h}" viewBox="0 0 320 180">${cena(sg)}</svg></g>` + ret(cx + .5, cy + .5, w - 1, h - 1, 'none', R, 'stroke="#fff" stroke-opacity=".14"') +
      ret(cx + w / 2 - 41, y2 - 27, 82, 19, '#000', 9.5, 'fill-opacity=".65"') + txt(codigo(sg), cx + w / 2, y2 - 13.5, 11, '#fff', 600, meio) + txt(nome, cx + 7, y2 + 15, 11.5, '#f0f0f2', 600) + txt(dura.replace(/^[0:]+(?=.{4})/, ''), cx + w - 7, y2 + 15, 11, '#f0f0f2', 400, 'text-anchor="end"') + txt(`${de} – ${ate}`, cx + 7, y2 + 30, 10.5, '#a5a5ac'), k, `translate(0 ${n((1 - k) * 8)})`);
    // Sem o mod, o que aparece é o aviso do Premiere, que diz tudo menos o quadro.
    const av = com ? 0 : i ? vai(t, chega, chega + .05) : some(t, chega, 2.6);
    if (av) s += g(solta(ret(pts[i][1] + 14, 212, 132, 62, '#f7f7f7', 3), 4, 8, .5) + [nome, 'Start: ' + de, 'End: ' + ate, 'Duration: ' + dura].map((l, j) => txt(l, pts[i][1] + 20, 226 + j * 14, 10.5, '#3c3c3c')).join(''), av);
    s += mouse(...passeio(t, [[0, 590, 330], ...pts]), t);
    return s + (com ? balao('A agulha nem se mexeu', X0 + 92, 334, true, vai(t, 1.7, 1.9)) : balao('Que quadro é este?', i ? 505 : 300, 150, false, i ? vai(t, 3.4, 3.6) : some(t, 1.1, 2.7)));
  }

  // ------------------------------------------------------------ J-Cut e L-Cut
  function jlCut(t, com) {
    const z = 50, C = 5.2, fim = 11, p = vai(t, 1.5, 2.7), q = com ? vai(t, 4.6, 5.7) : 0, cv = C + (com ? 1.7 * p : 0), ca = C - 1.5 * q, b0 = com ? cv : C + 1.7 * p, a1 = com ? ca : C, a2 = com ? ca : C + 1.7 * p, v = t < 3.6;
    const sel = (l) => com && (l ? t > 1 && v : t > 4), faixas = [['V2', 40, { alvo: false }], ['V1', 78], ['A1', 78]];
    let topo, X1;
    let s = tela + tempo(z, 0, 1.2, { faixas, alt: { V1: 78, V2: 40 }, som: false, seq: [['V1', 0, com ? cv : C, 'neon.mp4', COR.video, foto(''), sel(1)], ['V1', b0, fim - b0, 'ondas.mp4', COR.video, foto('', 'ondas'), sel(1)]], mais: (Y, X) => {
      topo = Y; X1 = X;
      const borda = (a, b) => (sel(0) ? ret(X(a) + .5, Y.A1 + .5, (b - a) * z - 2, 76, 'none', 2.5, 'stroke="#fff" stroke-width="2.200"') : '');
      // A entrada do segundo clipe: dois keyframes na linha da opacidade.
      const k0 = X(b0) + 5, k1 = k0 + 34, y = Y.V1, ch = linha(`M${n(k0)} ${y + 66}L${n(k1)} ${y + 26}H${n(X(fim) - 4)}`, '#fff', 1.4) + [[k0, y + 66], [k1, y + 26]].map(([a, b]) => bola(n(a), b, 4, '#fff')).join('');
      return som(X(0), Y.A1, a1 * z - 1, 77, 'neon.mp4') + som(X(a2), Y.A1, (fim - a2) * z - 1, 77, 'ondas.mp4') + borda(0, a1) + borda(a2, fim) + (com ? ch : '');
    } });
    const xv = X1(b0), xa = X1(a2), yv = topo.V1 + 40, ya = topo.A1 + 44, x0 = X1(C), preso = (t > 1.4 && t < 2.8) || (com && t > 4.5 && t < 5.8);
    if (com && t > 1.4 && t < 3.4) s += g(linha(`M${n(xv)} ${topo.V1}v78`, VERM, 3), some(t, 1.4, 3.4));
    if (com && t > 4.5) s += g(linha(`M${n(xa)} ${topo.A1}v78`, VERM, 3), some(t, 4.5, 6.2));
    const m = t < 1.4 ? passeio(t, [[0, 590, 330], [1.2, x0, yv]]) : t < 2.9 || !com ? [xv, yv] : t < 4.5 ? passeio(t, [[2.9, X1(cv), yv], [4.2, x0, ya]]) : [xa, ya];
    return s + mouse(...m, t, [], preso) + (com ? balao(v ? 'J-Cut: o som entra antes da imagem' : 'L-Cut: o som segue na próxima imagem', 400, 334, true, v ? some(t, 1.7, 3.6) : vai(t, 4.9, 5.1)) : balao('Um buraco no vídeo e no som', 400, 334, false, vai(t, 2.4, 2.6)));
  }

  // ------------------------------------------------------------ Selos, Alinhar e Raio-X
  const AMAR = '#ffd65c', AZUL = '#7de0ff', FKIT = [['V4', 58, { alvo: false }], ['V3', 58, { alvo: false }], ['V2', 58, { alvo: false }], ['V1', 58, { alvo: false }], ['A1', 40]], AKIT = { V4: 58, V3: 58, V2: 58, V1: 58 };
  function selo(d, y, cor, texto, pai) {
    const w = texto ? 27 + Demo.PECAS.largo(texto) * 6.7 : 23, x = d - w, cx = x + 12, T = '#16161a';
    const ic = pai ? linha(`M${n(cx)} ${y - 2}l-5 6M${n(cx)} ${y - 2}l5 6`, T, 1.8) + bola(n(cx), y - 4, 3, T) + bola(n(cx - 5), y + 4, 2.4, T) + bola(n(cx + 5), y + 4, 2.4, T)
      : `<g transform="translate(${n(cx)} ${y}) rotate(-40)">${ret(-7.8, -3, 8.6, 6, 'none', 3, `stroke="${T}" stroke-width="1.800"`)}${ret(-.8, -3, 8.6, 6, 'none', 3, `stroke="${T}" stroke-width="1.800"`)}</g>`;
    return ret(n(x), y - 10, n(w), 20, cor, 5, 'stroke="#000" stroke-opacity=".55" stroke-width="1.500"') + ic + (texto ? txt(texto, n(x + 23), y + 4.3, 12, T, 700) : '');
  }
  function selos(t, com) {
    const z = 44, C = [['V4', .4, 9.6, 'Controle', '#7a1c1e', ''], ['V3', 1, 6, 'coelho.png', COR.imagem, FCOELHO], ['V2', 2.4, 7, 'coroa.png', COR.imagem, FCOROA], ['V1', 1.6, 5, 'Título', COR.titulo, TITULO]], k = com ? vai(t, .7, 1, solto) : 0, k2 = com ? vai(t, 2.8, 3.1, solto) : 0;
    const s = tela + tempo(z, 0, 1.2, { faixas: FKIT, alt: AKIT, altSom: 40, seq: C, mais: (Y, X) => { const D = (i) => X(C[i][1] + C[i][2]) - 7, m = (f) => Y[f] + 38; return g(selo(D(1), m('V3'), AMAR, 'Controle') + selo(D(2), m('V2'), AMAR, 'Controle') + selo(D(0), m('V4'), AMAR, '2', true), k) + g(selo(D(3), m('V1'), AZUL, 'coroa.png') + selo(D(2) - 85, m('V2'), AZUL, '1', true), k2); } });
    return s + (com ? balao(t < 2.8 ? 'O coelho e a coroa seguem o Controle' : 'E o título segue a coroa', 400, 334, true, t < 2.8 ? some(t, .9, 2.7) : vai(t, 2.9, 3.1)) : balao('Quem segue quem?', 400, 334, false, vai(t, .5, .7)));
  }
  function alinhar(t, com) {
    const a = com ? vai(t, 2.5, 2.85, solto) : 0, b = com ? vai(t, 5.1, 5.45, solto) : 0, cy = 92, F = [[58, 66, .62, corpo()], [128, 122, .8, corpo() + coroa()], [262, 84, .62, corpo()]], alvo = [58, 160, 262];
    const cx = (i) => mix(F[i][0], alvo[i], b), y = (i) => mix(F[i][1], cy, a), cena = fundo('neon') + (a ? g(linha(`M8 ${cy}H312`, ROSA, 1.6, 'stroke-dasharray="6 5"'), some(t, 2.5, 4.4)) : '') + F.map(([, , k, d], i) => boneco(cx(i), y(i) + 34 * k, k, 0, d)).join('') + (b ? g([[88, 122], [198, 232]].map(([p, q]) => linha(`M${p} 150H${q}M${p} 145v10M${q} 145v10`, ROSA, 2)).join(''), vai(t, 5.4, 5.6)) : '');
    const seq = [['V3', 1, 6, 'coelho 1.png', COR.imagem, FCOELHO, com], ['V2', 1, 6, 'coroa.png', COR.imagem, FCOROA, com], ['V1', 1, 6, 'coelho 2.png', COR.imagem, FCOELHO, com]];
    let s = tela + lateral(!com ? 'No olho' : b ? 'Mesmo vão' : a ? 'Alinhados' : 'Três clipes', !com ? 'cada um numa altura' : b ? 'em dois cliques' : a ? 'na mesma altura' : 'selecionados', a > .5) + monitor(150, 0, 490, ALTO, cena, 2) + tempo(42, 0, 2, { ...BAIXO, faixas: [['V3', 34, { alvo: false }], ['V2', 34, { alvo: false }], ['V1', 34]], alt: { V3: 34, V2: 34, V1: 34 }, som: false, seq });
    if (!com) return s + balao('Digitar números até parecer certo', 395, 150, false, vai(t, .5, .7));
    const mx = X0 + 40, my = 196, ab = Math.max(some(t, .9, 2.6), some(t, 3.6, 5.2)), v2 = t > 3.4;
    s += g(menu(mx, my, 160, ['Nest...', 'Alinhar e distribuir', 'Label', 'Rename...'], 1, 1) + menu(mx + 158, my - 10, 176, ['Esquerda', 'Centro na vertical', 'Distribuir na horizontal', 'Distribuir na vertical'], v2 ? 2 : 1, (v2 ? t > 4.6 : t > 1.9) ? (v2 ? 2 : 1) : -1), ab);
    return s + mouse(...passeio(t, [[0, 600, 340], [.75, mx, 290], [1.1, mx, 290], [2, mx + 250, my + 26], [2.7, mx + 250, my + 26], [3.4, mx, 290], [3.7, mx, 290], [4.7, mx + 250, my + 47], [5.4, mx + 250, my + 47], [6.2, 600, 340]]), t, [.85, 2.3, 3.5, 4.95]);
  }
  // Animar texto: o menu no clipe de texto, as letras caindo uma a uma e os dois keyframes no Effect Controls.
  function texto(t, com) {
    const frase = 'ANIMAR', x0 = 82, passo = 33, ini = 3, anda = com ? lim((t - ini) / 1.5) : 0, op = (i) => lim((anda - i / 5 * .6) / .4), antes = !com || t < ini - .2;
    const quica = (u) => { const N = 7.5625, D = 2.75; return u < 1 / D ? N * u * u : u < 2 / D ? N * (u -= 1.5 / D) * u + .75 : u < 2.5 / D ? N * (u -= 2.25 / D) * u + .9375 : N * (u -= 2.625 / D) * u + .984375; };
    const letras = [...frase].map((c, i) => { const u = antes ? 1 : op(i), y = -110 * (1 - quica(u)); return antes || u > 0 ? g(txt(c, x0 + i * passo, 116, 42, '#fff', 800, meio), antes ? 1 : Math.min(1, u * 3), `translate(0 ${n(y)})`) : ''; }).join('');
    const ch = com && t > ini - .2, seq = [['V2', 1, 6, 'Título', COR.titulo, TITULO, true], ['V1', 0, 14, 'neon.mp4', COR.video, foto('')]], ag = ch ? 1 + anda * 1.6 : 2.4;
    let s = tela + controles(0, 0, 190, ALTO, 'Título', ch ? [['Text Motion'], ['In', String(Math.round(anda * 100)), true], ['Stagger', '65', false], ['Easing', 'Bounce', false], ['Position Y', '-260', false]] : [['Text'], ['Position', '', false], ['Scale', '', false], ['Rotation', '', false]]) + monitor(194, 0, 446, ALTO, fundo('neon') + letras, 2) + tempo(42, 0, ag, { ...BAIXO, faixas: [['V3', 34, { alvo: false }], ['V2', 34, { alvo: false }], ['V1', 34]], alt: { V3: 34, V2: 34, V1: 34 }, som: false, seq });
    if (!com) return s + balao('O texto inteiro é um bloco só', 417, 150, false, vai(t, .5, .7));
    const mx = X0 + 60, my = 190, ab = some(t, .9, 2.8);
    s += g(menu(mx, my, 150, ['Nest...', 'Animar texto', 'Label', 'Rename...'], 1, 1) + menu(mx + 148, my - 10, 168, ['Surgir', 'Pulo', 'Queda com quique', 'Desfoque', 'Cartas 3D'], 2, t > 1.9 ? 2 : -1), ab);
    return s + mouse(...passeio(t, [[0, 600, 340], [.75, mx, 286], [1.1, mx, 286], [2, mx + 240, my + 47], [2.7, mx + 240, my + 47], [3.6, 600, 340]]), t, [.85, 2.4]) + balao('Letra por letra, com keyframes', 417, 334, true, vai(t, 4.7, 4.9));
  }
  // Uma janela qualquer em cima, com a imagem; a timeline embaixo.
  function colarArq(t, com) {
    const z = 42, foi = com && t > 3, dura = 3, ag = foi ? 3 + dura : 3, aperta = (k, x, y, a, b) => g(ret(x, y, 92, 32, '#f4f4f6', 7) + txt(k, x + 46, y + 21, 14, '#16161a', 700, meio), some(t, a, b));
    const seq = [['V1', 0, 12, 'gameplay.mp4', COR.video, foto('')], ...(foi ? [['V2', 3, dura, 'Colado.png', COR.imagem, FCOROA, true]] : [])];
    let s = tela + tempo(z, 0, ag, { ...BAIXO, faixas: [['V3', 34, { alvo: false }], ['V2', 34, { alvo: false }], ['V1', 34]], alt: { V3: 34, V2: 34, V1: 34 }, som: false, seq });
    s += ret(150, 10, 340, 168, '#ececf0', 8) + ret(150, 10, 340, 24, '#cfcfd8', 8) + [0, 1, 2].map((i) => bola(166 + i * 13, 22, 4, '#8f8f9a')).join('') + ret(236, 46, 168, 118, '#2b2b3a', 5) + boneco(320, 118, .9, 0, corpo() + coroa()) + (t > .7 ? ret(233, 43, 174, 124, 'none', 7, `stroke="${VERM}" stroke-width="3"`) : '');
    if (!com) return s + balao(t < 1.6 ? 'Copiou a imagem' : 'E agora: salvar, importar, achar, arrastar', 320, 334, false, vai(t, .6, .8));
    s += aperta('Ctrl + C', 510, 80, .9, 2.1) + aperta('Ctrl + V', 510, 300, 2.7, 4.2);
    return s + mouse(...passeio(t, [[0, 600, 200], [.7, 350, 120], [1.6, 350, 120], [2.3, 470, 270], [9, 470, 270]]), t, [.75, 2.4]) + balao('Entrou na agulha, sem apagar nada', 320, 334, true, vai(t, 3.4, 3.6));
  }
  function inserir(t, com) {
    const z = 42, foi = com && t > 4.3, nasce = [['V1', 4, 3, 'Camada de ajuste', COR.titulo, '', true]], bx = X0 + 5.4 * z, by = 262;
    const seq = [['V1', 0, 4, 'neon.mp4', COR.video, foto('')], ['V1', 7, 5, 'raios.mp4', COR.video, foto('', 'raios')], ...(foi ? nasce : [])];
    let s = tela + tempo(z, 0, 2, { ...BAIXO, faixas: [['V2', 34, { alvo: false }], ['V1', 34]], alt: { V2: 34, V1: 34 }, som: false, seq });
    if (!com) return s + balao(t < 1.4 ? 'Um buraco para preencher' : 'Criar no Projeto, achar, arrastar', 320, 150, false, vai(t, .2, .4));
    const sub = t > 2 ? 0 : -1, m = some(t, 1, 4.3);
    s += g(menu(bx, 60, 170, ['Ripple Delete', 'Criar aqui', 'Importar aqui'], 1, t > 1.7 ? 1 : -1), m);
    s += g(menu(bx - 178, 82, 176, ['Camada de ajuste', 'Null', 'Cor sólida', 'Texto', 'Nova sequência'], 0, t > 3.1 ? 0 : sub - 1), some(t, 2, 4.3));
    return s + mouse(...passeio(t, [[0, 560, 330], [.8, bx, by], [1.1, bx, by], [1.8, bx + 60, 96], [2.3, bx + 60, 96], [3, bx - 80, 96], [9, bx - 80, 96]]), t, [.9, 4]) + balao('Do tamanho do buraco', 200, 190, true, vai(t, 4.5, 4.7));
  }
  const PESO = [['V3', 'estabilizado.mp4', 'Warp Stabilizer', 210, 1], ['V2', 'abertura', 'nest e Lumetri', 96, .46], ['V2', 'coroa.png', 'imagem 8K', 41, .2], ['V1', 'b-roll.mp4', 'vídeo', 12, .06]], calor = (k) => (k > .8 ? '#e8423e' : k > .3 ? '#f0ba46' : k > .1 ? '#a8c25c' : '#5cc882');
  function raiox(t, com) {
    const seq = [['V3', 7, 4.4, 'estabilizado.mp4', COR.video, foto('', 'raios')], ['V2', 1, 3, 'abertura', '#3c8f43', TITULO], ['V2', 4.6, 2.2, 'coroa.png', COR.imagem, FCOROA], ['V1', 0, 12, 'b-roll.mp4', COR.video, foto('')]], z = 42, foi = com && t > 6.1, ag = com ? (foi ? 9 : 2) : t < 1.2 ? 6 + t * 1.2 : 7.44 + Math.floor((t - 1.2) * 2.5) * .16;
    let s = tela + tempo(z, 0, ag, { seq, sel: foi ? 'estabilizado.mp4' : '' });
    if (!com) return s + balao(t < 1.2 ? 'Tocando' : 'Travou aqui. Por causa de quê?', 400, 334, false, vai(t, .1, .3));
    const mx = X0 + 90, my = 128, wx = 262, wy = 74, ww = 340, wh = 236, u = lim((t - 2.5) / 1.6), pronto = t > 4.2, w = vai(t, 2.2, 2.4);
    s += g(menu(mx, my, 160, ['Nest...', 'Raio-X do peso', 'Label', 'Rename...'], 1, t > 1.6 ? 1 : -1), some(t, .9, 2.2));
    let j = solta(ret(wx, wy, ww, wh, '#1e1e20', 4, 'stroke="#46464c"'), 10, 14, .7) + txt('Raio-X do peso', wx + 16, wy + 25, 14, '#fff', 700) + linha(`M${wx + ww - 26} ${wy + 14}l11 11M${wx + ww - 15} ${wy + 14}l-11 11`, '#bebec4', 1.5);
    if (!pronto) j += txt(`Cronometrando quadro ${Math.min(24, Math.floor(u * 24) + 1)} de 24`, wx + 16, wy + 60, 12.5, '#fff') + ret(wx + 16, wy + 74, ww - 32, 7, '#34343a', 3.5) + ret(wx + 16, wy + 74, n(Math.max(7, (ww - 32) * u)), 7, VERM, 3.5);
    else {
      j += txt('Quadro mais lento: 412 ms. Mais leve: 38 ms', wx + 16, wy + 47, 12, '#a0a0a8');
      PESO.forEach(([v, nome, por, ms, k], i) => { const y = wy + 58 + i * 42, p = vai(t, 4.25 + i * .14, 4.8 + i * .14); j += g((i === 0 && t > 5.6 ? ret(wx + 1, y, ww - 2, 42, '#2c2c30') : '') + txt(v, wx + 16, y + 17, 12, '#a0a0a8') + txt(nome, wx + 42, y + 17, 12.5, '#fff', 700) + txt(por, wx + ww - 76, y + 17, 11.5, '#a0a0a8', 400, 'text-anchor="end"') + txt(`~${ms} ms`, wx + ww - 16, y + 17, 12.5, '#fff', 700, 'text-anchor="end"') + ret(wx + 16, y + 26, ww - 32, 6, '#34343a', 3) + ret(wx + 16, y + 26, n(Math.max(6, (ww - 32) * k * p)), 6, calor(k), 3), p); });
    }
    return s + g(j, w * (1 - vai(t, 6.7, 7))) + mouse(...passeio(t, [[0, 590, 340], [.75, mx, my], [1.05, mx, my], [1.75, mx + 80, my + 37], [2.6, mx + 80, my + 37], [5.6, wx + 120, wy + 82], [6.6, wx + 120, wy + 82]]), t, [.85, 2.05, 6]) + balao('Um clique leva até o culpado', 420, 334, true, vai(t, 6.4, 6.6));
  }

  // ------------------------------------------------------------ menus
  const ASS = { e: '#ff8a80', c: '#90b8ff', t: '#ffca66', i: '#7ed9a0', m: '#c9a4ff', p: '#ff7070', o: '#b0b0b6' };
  const IC = { tesoura: 'M-4-5 3 4M4-5-3 4M-3 4a1.600 1.600 0 1 0 .1 0M3 4a1.600 1.600 0 1 0 .1 0', copia: 'M-2-2h6v7h-6zM-4 3v-7h6', lixo: 'M-4-3h8M-3-3l.6 8h4.800l.6-8M-1-3v-2h2v2', caixa: 'M-5-4h10v3h-10zM-4-1v6h8v-6M-1 1.500h2', nome: 'M-5-3h10v6h-10zM-2-5v10', relogio: 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M0-3v3l2 1', quadro: 'M-5-4h10v8h-10zM-2-1h4v2h-4z', cheio: 'M-4 4 4-4M0-4h4v4M0 4h-4v-4', lapis: 'M-4 4l1-3 5-5 2 2-5 5z', pasta: 'M-5-3h3l1 1h6v6h-10z', pecas: 'M-4-4h3v3h-3zM-4 1h3v3h-3zM1 1h3v3h-3zM3-5l2 2-2 2-2-2z', mais: 'M-4 0h.1M0 0h.1M4 0h.1', etiqueta: 'M-5-1l4-4h5v5l-4 4zM2-2h.1', certo: 'M-4 0l3 3 5-6', engr: 'M-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M0-5v2M0 3v2M-5 0h2M3 0h2', cor: 'M0-5a5 5 0 1 0 0 10c2 0 0-3 2-3h2c2-4-1-7-4-7' };
  const itemH = 21;
  // l: [assunto, ícone, nome, atalho ou '>'], 0 para uma linha, ['#', assunto, nome] para um título.
  const bonito = (x, y, w, l, em = -1, borda = true) => {
    const alt = l.reduce((a, i) => a + (i ? itemH : 9), 0) + 10; let a = y + 5, s = borda ? solta(ret(x, y, w, alt, '#1f1f1f', 8, 'stroke="#4a4a4a" stroke-width=".8"'), 10, 14, .6) : '';
    l.forEach((i, k) => { if (!i) { s += ret(x + 10, a + 4, w - 20, 1, '#3c3c3c'); a += 9; return; } const m = a + itemH / 2;
      if (i[0] === '#') s += txt(i[2], x + 14, m + 4, 11, ASS[i[1]], 700);
      else s += (k === em ? ret(x + 4, a, w - 8, itemH, '#3c3c3c', 5) : '') + `<g transform="translate(${n(x + 19)} ${n(m)})">${linha(IC[i[1]], ASS[i[0]], i[1] === 'mais' ? 2.4 : 1.3, 'stroke-linecap="round" stroke-linejoin="round" fill="none"')}</g>` + txt(i[2], x + 34, m + 4, 11.5, '#ececee', 400, Demo.PECAS.cabe(i[2], w - 44, 6.2)) + (i[3] === '>' ? linha(`M${x + w - 16} ${n(m - 3.5)}l3.500 3.500-3.500 3.500`, '#8a8a90', 1.3) : i[3] ? txt(i[3], x + w - 12, m + 4, 10.5, '#8a8a90', 400, Demo.PECAS.fim) : '');
      a += itemH; });
    return s;
  };
  const VELHO = ['Cut', 'Copy', '*Paste Attributes...', 'Remove Attributes...', 'Clear', 'Ripple Delete', '-', 'Edit Original', '*Edit in Adobe Photoshop', '*License...', 'Replace With After Effects Composition', '*Replace With Clip', 'Render and Replace...', '*Restore Unrendered', '*Restore Captions from Source Clip', '-', 'Enable', '*Unlink', '*Group', '*Ungroup', '*Synchronize', '*Merge Clips...', 'Nest...', 'Make Subsequence', '*Multi-Camera', '-', 'Label', '-', 'Speed/Duration...', 'Scene Edit Detection...', '-', 'Frame Hold Options...', 'Add Frame Hold'];
  const RES = [['e', 'tesoura', 'Cut', 'Ctrl+X'], ['e', 'copia', 'Copy', 'Ctrl+C'], ['e', 'lixo', 'Clear'], 0, ['c', 'certo', 'Enable'], ['c', 'caixa', 'Nest...'], ['c', 'etiqueta', 'Label', '>'], ['c', 'nome', 'Rename...'], 0, ['t', 'relogio', 'Speed/Duration...'], ['i', 'quadro', 'Fit to frame'], 0, ['p', 'pecas', 'PrimeMod', '>'], ['o', 'mais', 'Mais', '>']];
  const GRU = [['e', 'tesoura', 'Cut', 'Ctrl+X'], ['e', 'copia', 'Copy', 'Ctrl+C'], ['e', 'lixo', 'Clear'], 0, ['c', 'caixa', 'Clipe', '>'], ['t', 'relogio', 'Tempo', '>'], ['i', 'quadro', 'Imagem', '>'], ['m', 'pasta', 'Mídia', '>'], ['p', 'pecas', 'PrimeMod', '>']];
  const COLS = [[['#', 'e', 'Editar'], ['e', 'tesoura', 'Cut'], ['e', 'copia', 'Copy'], ['e', 'lixo', 'Clear'], 0, ['#', 'c', 'Clipe'], ['c', 'caixa', 'Nest...'], ['c', 'etiqueta', 'Label', '>'], ['c', 'nome', 'Rename...']], [['#', 't', 'Tempo'], ['t', 'relogio', 'Speed/Duration...'], ['t', 'engr', 'Frame Hold...'], ['t', 'engr', 'Time Interpolation'], 0, ['#', 'i', 'Imagem'], ['i', 'quadro', 'Fit to frame'], ['i', 'cheio', 'Fill frame'], ['i', 'engr', 'Field Options...']], [['#', 'm', 'Mídia'], ['m', 'lapis', 'Edit Original'], ['m', 'pasta', 'Reveal in Project'], ['m', 'engr', 'Render and Replace'], 0, ['#', 'p', 'PrimeMod'], ['p', 'cor', 'Colorir por tipo'], ['p', 'quadro', 'Alinhar e distribuir'], ['p', 'copia', 'Duplicar nest']]];
  function menusBonitos(t, com) {
    const mx = X0 + 60, my = 196, fecha = (a, b) => some(t, a, b);
    let s = tela + tempo(42, 0, 2, { sel: 'neon.mp4' });
    if (!com) {
      let v = solta(ret(250, 6, 268, 348, '#2b2b2b', 3, 'stroke="#5a5a5a" stroke-width=".8"'), 10, 14, .6), y = 11;
      for (const i of VELHO) { if (i === '-') { v += ret(258, y + 2, 252, .8, '#4c4c4c'); y += 5; } else { v += txt(i.replace('*', ''), 276, y + 8.6, 9, i[0] === '*' ? '#777' : '#e6e6e6'); y += 11.1; } }
      return s + g(v, vai(t, .6, .75)) + mouse(...passeio(t, [[0, 590, 330], [.5, mx, my], [.8, mx, my], [1.5, 330, 90], [2.4, 330, 290], [3, 330, 180]]), t, [.55]) + (t > 1.7 ? balao('Cadê o Nest?', 170, 320, false, vai(t, 1.7, 1.9)) : '');
    }
    s += g(bonito(262, 26, 176, RES, t > 1.6 ? 5 : -1), fecha(.6, 2.8)) + g(bonito(236, 60, 156, GRU, 5) + g(bonito(396, 154, 176, [['t', 'relogio', 'Speed/Duration...'], ['t', 'engr', 'Frame Hold Options...'], ['t', 'engr', 'Add Frame Hold'], ['t', 'engr', 'Time Interpolation', '>']], t > 4.3 ? 0 : -1), vai(t, 3.5, 3.7)), fecha(2.9, 5.1));
    const c = 5.2;
    s += g(solta(ret(110, 66, 500, 196, '#1f1f1f', 8, 'stroke="#4a4a4a" stroke-width=".8"'), 10, 14, .6) + COLS.map((l, i) => bonito(114 + i * 165, 68, 162, l, i === 2 && t > 6.4 ? 7 : -1, false)).join(''), vai(t, c, c + .18));
    const pos = t < 2.9 ? passeio(t, [[0, 590, 330], [.5, mx, my], [.9, mx, my], [1.6, 330, 146]]) : t < c ? passeio(t, [[2.9, 330, 146], [3.4, 300, 188], [3.8, 300, 188], [4.3, 450, 172]]) : passeio(t, [[c, 450, 172], [6.3, 500, 224]]);
    return s + mouse(...pos, t, [.55]) + balao(t < 2.8 ? 'Resumido' : t < 5.1 ? 'Em grupos' : 'Em colunas', 340, 338, true, 1);
  }

  // ------------------------------------------------------------ Puppet e Ícones nas faixas
  // O boneco é de traço grosso para dobrar de verdade: os pinos são as pontas e as juntas dele.
  function puppet(t, com) {
    const u = com ? vai(t, 3.4, 4.2) : 0, onda1 = com && t > 4.2 ? Math.sin((t - 4.2) * 5) * .14 : 0, a = u - Math.abs(onda1), cor = '#ffb545', tr = (x, y) => [272.33 + x * .7667, 24 + y * .7667];
    const osso = (d, l) => linha(d, '#3a2208', l + 5) + linha(d, cor, l), mx = mix(84, 98, a), my = mix(112, 22, a);
    const braco = `M150 78Q${n(mix(116, 114, a))} ${n(mix(82, 76, a))} ${n(mx)} ${n(my)}`, outro = 'M170 78Q204 84 226 112', p1 = 'M152 124L138 166', p2 = 'M168 124L182 166';
    const cena = fundo('neon') + [braco, outro, p1, p2].map((d) => osso(d, 15)).join('') + osso('M160 78V122', 34) + bola(160, 44, 24, cor, 'stroke="#3a2208" stroke-width="2.500"') + bola(152, 41, 3, '#3a2208') + bola(168, 41, 3, '#3a2208') + linha('M151 52q9 7 18 0', '#3a2208', 2.4);
    const by = 326, lig = com && t > 1, pino = (x, y, q) => { const [X, Y] = tr(x, y), k = com ? vai(t, q, q + .12, solto) : 0; return g(bola(X, Y, 6.5 * k, '#141414') + bola(X, Y, 4.8 * k, '#ffd11a'), k); };
    let s = tela + lateral(!com ? 'Dura' : t < 1 ? 'Um clipe' : t < 3.3 ? 'Pinos' : 'Dobra', !com ? 'só anda inteira' : t < 1 ? 'selecionado' : t < 3.3 ? 'um clique cada' : 'só onde você puxa', com && t > 3.3) + monitor(150, 0, 490, ALTO, com ? cena : `<g>${fundo('neon')}<g transform="translate(${n(Math.sin(t * 2.2) * 46)} 0)">${cena.slice(fundo('neon').length)}</g></g>`, 2);
    s += tempo(42, 0, 2, { ...BAIXO, seq: [['V2', 1, 5, 'boneco.png', COR.imagem, '', com], ['V1', 0, 12, 'neon.mp4', COR.video, foto('')]] });
    if (!com) return s + balao('Para acenar, só cortando o braço fora', 395, 340, false, vai(t, .6, .8));
    s += ret(0, by - 8, 26, 34, PR.painel) + ret(3, by - 3, 20, 20, lig ? VERM : '#4a1719', 4) + linha(`M13 ${by + 6}V${by + 13}`, '#fff', 1.8) + bola(13, by + 3.5, 3.6, '#fff');
    s += pino(160, 116, 1.7) + pino(160, 27, 2.2) + pino(mx, my, 2.8);
    const M = tr(mx, my), pos = t < 3.3 ? passeio(t, [[0, 200, 300], [.9, 14, by + 7], [1.1, 14, by + 7], [1.65, ...tr(160, 116)], [1.8, ...tr(160, 116)], [2.15, ...tr(160, 27)], [2.3, ...tr(160, 27)], [2.75, ...tr(84, 112)]]) : M;
    return s + mouse(...pos, t, [1, 1.7, 2.2, 2.8], t > 3.3) + balao(t < 1.4 ? 'Ligue o alfinete' : t < 3.2 ? 'Clique para pôr os pinos' : 'Puxe, e o resto fica no lugar', 395, 340, true, t < 1.4 ? some(t, .2, 1.4) : t < 3.2 ? some(t, 1.5, 3.2) : vai(t, 3.3, 3.5));
  }
  // Os desenhos da DLL (mods/premiere-icones-faixas/desenhos.h), na grade de 16.
  const DESENHO = {
    video: ['#5aa9ff', (c) => ret(1.2, 4, 9.2, 8, c, 1.6) + `<path d="M11.400 7.200L14.800 4.800V11.200L11.400 8.800Z" fill="${c}"/>`], imagem: ['#c79bf2', (c) => ret(1.8, 2.8, 12.4, 10.4, 'none', 1.6, `stroke="${c}" stroke-width="1.300"`) + bola(5.3, 6.2, 1.2, c) + linha('M2.600 12L6.600 8.800L8.600 10.400L10.800 8L13.600 10.800', c, 1.3)],
    texto: ['#ff85b3', (c) => linha('M3.200 5.200V3.400H12.800V5.200M8 3.400V12.800M6.200 12.800H9.800', c, 1.6)], voz: ['#4cc9dc', (c) => ret(1.8, 2.4, 12.4, 8.4, 'none', 2.6, `stroke="${c}" stroke-width="1.300"`) + `<path d="M4 10.800H8L4.400 14.200Z" fill="${c}"/>` + linha('M5.400 5.800V7.400M8 4.800V8.400M10.600 5.800V7.400', c, 1.3)],
    musica: ['#ae93f7', (c) => bola(4.6, 12, 2.1, c) + bola(11.4, 10.6, 2.1, c) + linha('M6.100 12V4.200L12.900 2.800V10.600', c, 1.4)], efeito: ['#ff9a55', (c) => `<path d="M9.800 1.200L3.200 9.200H7.200L6.200 14.800L12.800 6.600H8.800Z" fill="${c}"/>`],
    som: ['#9fb4c0', (c) => linha('M2.600 6.800V9.200M5.300 4.400V11.600M8 2.600V13.400M10.700 5V11M13.400 6.800V9.200', c, 1.5)],
  };
  function icones(t, com) {
    const alt = 46, TIPOS = ['texto', 'imagem', 'video', com && t < 5 ? 'som' : 'voz', 'musica', 'efeito'], F6 = [['V3', alt, { alvo: false }], ['V2', alt, { alvo: false }], ['V1', alt], ['A1', alt], ['A2', alt, { alvo: false }], ['A3', alt, { alvo: false }]], X6 = FX + 133, z = 44, topos = {};
    const seq = [['V3', .5, 3, 'Título', COR.titulo, TITULO], ['V3', 6, 3, 'Título 2', COR.titulo, TITULO], ['V2', 2, 3.4, 'coelho.png', COR.imagem, FCOELHO], ['V2', 7, 3, 'coroa.png', COR.imagem, FCOROA], ['V1', 0, 6, 'neon.mp4', COR.video, foto('')], ['V1', 6, 5, 'ondas.mp4', COR.video, foto('', 'ondas')]];
    let s = tela + tempo(z, 0, 1.2, { faixas: F6, alt: { V3: alt, V2: alt, V1: alt }, som: false, seq, mais: (Y, X) => { Object.assign(topos, Y); return som(X(.3), Y.A1, 4.4 * z, alt - 1, 'áudio 01.wav') + som(X(5.4), Y.A1, 5 * z, alt - 1, 'áudio 02.wav') + som(X(0), Y.A2, 14 * z, alt - 1, 'trilha.wav') + [1.2, 3.6, 7.4, 9.2].map((q) => som(X(q), Y.A3, .7 * z, alt - 1, '')).join(''); } });
    if (!com) return s + balao('Qual delas é a música?', 400, 344, false, vai(t, .5, .7));
    ['V3', 'V2', 'V1', 'A1', 'A2', 'A3'].forEach((f, i) => { const [c, d] = DESENHO[TIPOS[i]], k = vai(t, .5 + i * .14, .8 + i * .14, solto), y = topos[f] + alt / 2; s += g(ret(-9, -9, 18, 18, PR.painel) + `<g transform="translate(-8 -8)">${d(c)}</g>`, k, `translate(${X6} ${n(y)}) scale(${n(.6 + .4 * k)})`); });
    const y = topos.A1 + alt / 2, my = y + 10;
    s += g(menu(X6 + 8, my, 130, ['Automático', 'Voz', 'Música', 'Efeito sonoro'], 1, t > 4.2 ? 1 : -1), some(t, 3.4, 5));
    return s + mouse(...passeio(t, [[0, 600, 330], [2.4, 600, 330], [3.2, X6, y], [3.6, X6, y], [4.3, X6 + 60, my + 36], [5.2, X6 + 60, my + 36], [6.2, 420, 250]]), t, [3.35, 4.85]) + balao(t < 2.8 ? 'O ícone diz o que tem em cada uma' : t < 5 ? 'Errou? Clique e escolha' : 'Fica guardado', 420, 344, true, t < 2.8 ? some(t, 1.3, 2.8) : t < 5 ? some(t, 2.9, 5) : vai(t, 5.05, 5.25));
  }

  return {
    'jl-cut': { f: jlCut, dura: [3.2, 6.6] }, 'puppet': { f: puppet, dura: [3, 7] }, 'texto-animado': { f: texto, dura: [2.2, 6.4] }, 'icones-nas-faixas': { f: icones, dura: [2.6, 6.8] },
    'timeline-suave': { f: suave, dura: [4.4, 4.8] }, 'zoom-na-roda': { f: zoom, dura: [3, 5.2] }, 'arrastar-no-meio': { f: meioBotao, dura: [2.8, 3.2] }, 'agulha-no-clique': { f: clique, dura: [2.8, 3.2] },
    'quadro-a-quadro': { f: porQuadro, dura: [2.9, 3.4] }, 'tocar-sem-parar': { f: tocar, dura: [3, 4.2] }, 'solo-de-video': { f: solo, dura: [5, 4.6] }, 'expressoes': { f: expressoes, dura: [2.2, 8.2] },
    'null-e-ajuste': { f: (t, com) => (!com ? nulo(t, false) : t < 6.4 ? nulo(t, true) : pausa(t - 6.4)), dura: [2.6, 12] }, 'cor-automatica': { f: cores, dura: [1.8, 5] }, 'minimapa': { f: mapa, dura: [2.2, 5.2] }, 'miniatura': { f: miniatura, dura: [4.4, 5.2] },
    'selos-do-parent': { f: selos, dura: [2.2, 5.2] }, 'alinhar': { f: alinhar, dura: [2.4, 7] }, 'colar-arquivos': { f: colarArq, dura: [2.8, 5.4] }, 'inserir': { f: inserir, dura: [2.8, 6] }, 'raio-x': { f: raiox, dura: [3, 8] }, 'menus': { f: menusBonitos, dura: [3.2, 7.6] },
  };
})();

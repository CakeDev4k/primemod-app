// O que cada mod muda, em desenho: a mesma cena sem ele e com ele.
//
// quadro(id, t, com) devolve o SVG de um instante, sempre igual para o mesmo t. Assim a cena pode ser pausada, repetida
// e testada, e não há vídeo nem imagem do Premiere aqui dentro. São ilustrações: nenhum número medido aparece nelas.
'use strict';
(function (raiz) {
  const L = 640, A = 360, VERM = '#dc2626', ROSA = '#ff8a8a';
  const C = { painel: '#121214', alto: '#1c1c20', borda: '#2b2b31', clipe: '#33333a', clipe2: '#26262b', texto: '#ececee', mudo: '#8a8a93' };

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
  const txt = (s, x, y, tam = 12, cor = C.texto, peso = 400, mais = '') => `<text x="${n(x)}" y="${n(y)}" font-size="${tam}" fill="${cor}" font-weight="${peso}" ${mais}>${s}</text>`;
  const linha = (d, cor, larg = 1.5, mais = '') => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${larg}" stroke-linecap="round" stroke-linejoin="round" ${mais}/>`;
  const g = (dentro, op = 1, muda = '') => (op <= 0 ? '' : `<g opacity="${n(op)}" ${muda ? `transform="${muda}"` : ''}>${dentro}</g>`);
  const losango = (x, y, r, cor) => `<path d="M${n(x)} ${n(y - r)}L${n(x + r)} ${n(y)}L${n(x)} ${n(y + r)}L${n(x - r)} ${n(y)}Z" fill="${cor}"/>`;
  const borda = `stroke="${C.borda}"`, meio = 'text-anchor="middle"', fim = 'text-anchor="end"';
  // toques: quando o botão desce. Um anel sai do ponto a cada um.
  function mouse(x, y, t, toques = [], preso = false) {
    let s = '', p = preso;
    for (const q of toques) { const k = (t - q) / .55; if (k > 0 && k < 1) s += bola(x, y, 6 + 20 * solto(k), 'none', `stroke="${ROSA}" stroke-width="2" opacity="${n(1 - k)}"`); if (t > q - .06 && t < q + .14) p = true; }
    if (preso) s += bola(x, y, 13, ROSA, 'opacity=".22"');
    return s + `<path transform="translate(${n(x)} ${n(y)}) scale(${p ? 1.18 : 1.35})" d="M0 0V15.500L3.900 11.900L6.500 17.700L9.200 16.500L6.700 10.900L12 10.700Z" fill="#fff" stroke="#050505" stroke-width="1.300" stroke-linejoin="round"/>`;
  }
  const clipe = (x, y, w, h, nome, cor = C.clipe, mais = '') => ret(x, y, w, h, cor, 5, mais) + (nome ? txt(nome, x + 10, y + 18, 11.5, C.texto, 500) : '');
  const rotulo = (s, x, y) => txt(s, x, y, 11, C.mudo, 600);

  // ------------------------------------------------------------ Tema
  const CINZA = ['Cinza do Premiere', '#141414', '#1d1d1d', '#232323', '#323232', '#3d3d3d', '#d6d6d6', '#1473e6'];
  const PALETAS = [['Threshold', '#050505', '#0a0a0a', '#121212', '#1c1c1c', '#2b2b2b', '#ffffff', '#dc2626'], ['Miku', '#061014', '#0a1920', '#10262d', '#173740', '#28515c', '#ddfbff', '#63f3ee'],
    ['Violet', '#0a0414', '#120827', '#1c0c3b', '#2a1257', '#4b2088', '#e2d4fa', '#6d28d9'], ['Ember', '#0c0703', '#140b04', '#1f1206', '#2e1a08', '#55300c', '#fbe3c8', '#c2560a'], ['Blossom', '#120a0e', '#180d13', '#241320', '#341b2e', '#5a2c4a', '#fbdce8', '#d96a9b']];
  function janela(p, clara) {
    const [, base, painel, sup, alto, bor, tx, dest] = p, b = `stroke="${bor}"`;
    let s = ret(50, 14, 540, 290, base, 9) + `<path d="M50 23a9 9 0 0 1 9-9h522a9 9 0 0 1 9 9v31H50Z" fill="${clara ? '#f0f0f0' : painel}"/>`;
    const t = clara ? '#2a2a2a' : tx;
    s += txt('Premiere Pro', 64, 31, 11, t, 600) + ['File', 'Edit', 'Clip', 'Sequence', 'Window'].map((m, i) => txt(m, [64, 94, 126, 158, 222][i], 48, 10.5, t)).join('');
    s += [0, 1, 2].map((i) => bola(538 + i * 17, 28, 3.2, t, 'opacity=".55"')).join('');
    s += ret(56, 60, 190, 112, painel, 4, b) + ret(252, 60, 332, 112, painel, 4, b) + ret(56, 178, 528, 120, painel, 4, b);
    for (let i = 0; i < 6; i++) s += ret(66 + (i % 3) * 58, 72 + Math.floor(i / 3) * 48, 52, 32, i === 1 ? dest : alto, 3) + ret(66 + (i % 3) * 58, 108 + Math.floor(i / 3) * 48, 30, 4, tx, 2, 'opacity=".4"');
    s += ret(336, 68, 164, 86, base, 2) + `<path d="M336 154l46-44 30 27 24-20 64 37Z" fill="${alto}"/>` + bola(462, 90, 9, dest) + ret(336, 161, 164, 3, alto, 2) + ret(336, 161, 74, 3, dest, 2);
    for (let i = 0; i < 4; i++) s += ret(62, 200 + i * 23, 516, 20, sup, 2) + ret(66, 204 + i * 23, 24, 12, i === 1 || i === 2 ? dest : alto, 2);
    [[0, 150, 88], [0, 330, 120], [1, 100, 150], [1, 254, 116], [1, 374, 170], [2, 100, 150], [2, 254, 116], [2, 374, 170], [3, 100, 440]].forEach(([f, x, w]) => { s += ret(x, 202 + f * 23, w, 16, alto, 3, b) + ret(x + 6, 208 + f * 23, Math.min(38, w / 3), 4, tx, 2, 'opacity=".55"'); });
    return s + linha('M300 184V296', dest, 1.6) + `<path d="M295 182h10v6l-5 5-5-5Z" fill="${dest}"/>`;
  }
  const amostras = (p, op) => g(p.slice(1).map((c, i) => bola(66 + i * 21, 331, 7.5, c, `stroke="rgba(255,255,255,.25)"`)).join('') + txt(p[0], 590, 336, 15, C.texto, 600, fim), op);
  function tema(t, com) {
    if (!com) return janela(CINZA, true) + amostras(CINZA, 1);
    const passo = 1.45, i = Math.min(PALETAS.length - 1, Math.floor(t / passo)), p = vai(t - i * passo, .15, .95), antes = i ? PALETAS[i - 1] : CINZA;
    return janela(antes, !i) + `<clipPath id="demo-corte"><circle cx="300" cy="184" r="${n(p * 350)}"/></clipPath><g clip-path="url(#demo-corte)">${janela(PALETAS[i])}</g>` +
      (p > 0 && p < 1 ? bola(300, 184, p * 350, 'none', `stroke="${PALETAS[i][7]}" stroke-width="2" opacity="${n((1 - p) * .9)}" clip-path="inset(0)"`) : '') + amostras(antes, 1 - p * 2) + amostras(PALETAS[i], p * 2 - 1);
  }

  // ------------------------------------------------------------ Curvas
  function curva(x1, y1, x2, y2) {  // a mesma conta do cubic-bezier do CSS
    const b = (a, c, u) => 3 * a * u * (1 - u) * (1 - u) + 3 * c * u * u * (1 - u) + u * u * u;
    return (x) => { let a = 0, c = 1; for (let i = 0; i < 22; i++) { const u = (a + c) / 2; if (b(x1, x2, u) < x) a = u; else c = u; } return b(y1, y2, (a + c) / 2); };
  }
  function curvas(t, com) {
    const d1 = com ? vai(t, 1.1, 2) : 0, d2 = com ? vai(t, 2.3, 3.2) : 0, k = [mix(.33, .8, d1), mix(.33, 0, d1), mix(.67, .2, d2), mix(.67, 1, d2)], f = curva(...k);
    const ini = com ? 3.5 : .4, volta = Math.max(0, t - ini) % 1.9, anda = t < ini ? 0 : lim(volta / 1.35), X = (p) => 76 + 488 * p, cor = com ? VERM : '#7b7b85';
    let s = ret(30, 16, 580, 88, C.painel, 9, borda) + linha('M76 60H564', C.borda, 2);
    for (let i = 0; i <= 14; i++) s += bola(X(f(i / 14)), 60, 3.2, cor, 'opacity=".55"');
    s += ret(X(f(anda)) - 16, 44, 32, 32, com ? VERM : '#c9c9ce', 7);
    s += ret(30, 116, 580, 228, C.painel, 9, borda) + linha('M200 116V344', C.borda, 1);
    s += rotulo('Effect Controls', 46, 140) + ['Posição', 'Escala', 'Rotação'].map((m, i) => (i ? '' : ret(38, 153, 154, 25, C.alto, 5)) + txt(m, 60, 170 + i * 28, 12, i ? C.mudo : C.texto) + bola(48, 166 + i * 28, 3, i ? C.borda : cor)).join('');
    const ab = com ? vai(t, .35, 1, solto) : 0, x0 = 232, x1 = 578, yb = 320, yt = 146, Q = (p, v) => [mix(x0, x1, p), mix(yb, yt, v)];
    s += g(linha('M212 166H598', C.borda) + losango(x0, 166, 6, '#c9c9ce') + losango(x1, 166, 6, '#c9c9ce'), 1 - ab);
    if (ab) {
      let grade = ''; for (let i = 0; i <= 4; i++) grade += linha(`M${x0} ${n(mix(yb, yt, i / 4))}H${x1}`, C.borda, 1);
      const a = Q(0, 0), b = Q(1, 1), h1 = Q(k[0], k[1]), h2 = Q(k[2], k[3]);
      grade += `<path d="M${a}C${h1} ${h2} ${b}V${yb}Z" fill="${VERM}" opacity=".1"/>` + linha(`M${a}C${h1} ${h2} ${b}`, VERM, 3) + linha(`M${a}L${h1}`, '#fff', 1.3) + linha(`M${b}L${h2}`, '#fff', 1.3) + bola(...h1, 5.5, '#fff') + bola(...h2, 5.5, '#fff') + losango(...a, 7, ROSA) + losango(...b, 7, ROSA);
      if (t >= ini) grade += bola(...Q(anda, f(anda)), 6.5, '#fff', `stroke="${VERM}" stroke-width="3"`);
      s += g(grade, ab, `translate(0 ${n((1 - ab) * 24)})`);
      const m1 = Q(.33, .33), m2 = Q(.67, .67), solta = passeio(t, [[0, 330, 330], [.95, ...m1], [2, ...h1], [2.25, ...m2], [3.2, ...h2], [3.8, 590, 300]]);
      s += g(mouse(...(t > 1.1 && t < 2 ? h1 : t > 2.3 && t < 3.2 ? h2 : solta), t, [1.1, 2.3], (t > 1.1 && t < 2) || (t > 2.3 && t < 3.2)), 1 - vai(t, 3.4, 3.8));
    }
    return s;
  }

  // ------------------------------------------------------------ Arrastar nas faixas
  const olho = (x, y, vivo) => linha(`M${x - 10} ${y}c4-6 7-7.500 10-7.500s6 1.500 10 7.500c-4 6-7 7.500-10 7.500s-6-1.500-10-7.500Z`, vivo ? C.texto : '#55555d', 1.8) + (vivo ? bola(x, y, 3, C.texto) : linha(`M${x - 8} ${y + 8}L${x + 8} ${y - 8}`, '#55555d', 1.8));
  const cadeado = (x, y) => ret(x - 5, y - 1, 10, 8, '#55555d', 1.5) + linha(`M${x - 3} ${y - 1}v-3a3 3 0 0 1 6 0`, '#55555d', 1.6);
  function faixas(t, com) {
    const Y = (i) => 78 + i * 54, X = 148, quando = [0, 1, 2, 3, 4].map((i) => (com ? .9 + i * .27 : .8 + i * .95));
    let s = ret(30, 16, 580, 328, C.painel, 9, borda), feitos = 0;
    quando.forEach((q, i) => {
      const fora = vai(t, q, q + .22), y = Y(i); if (t >= q) feitos++;
      s += ret(38, y - 23, 134, 46, C.alto, 5) + cadeado(58, y) + ret(80, y - 11, 34, 22, C.clipe, 4) + txt('V' + (5 - i), 97, y + 4, 11.5, C.texto, 600, meio) + olho(X, y, t < q);
      s += g([[0, 130, 120], [70, 180, 90], [20, 100, 230], [120, 210, 60], [0, 250, 130]][i].reduce((a, w, j, l) => { const x = 184 + l.slice(0, j).reduce((p, v) => p + v + 6, 0); return a + (j || w ? ret(x, y - 21, w, 42, j % 2 ? C.clipe : '#404049', 5) + ret(x + 10, y - 11, Math.min(46, w / 2), 5, C.texto, 2, 'opacity=".45"') : ''); }, ''), 1 - fora * .8);
    });
    const y = com ? mix(Y(0), Y(4), lim((t - .9) / 1.08)) : passeio(t, quando.flatMap((q, i) => [[i ? q - .3 : .3, X, i ? Y(i) : 200], [q + .3, X, Y(i)]]))[1], preso = com && t > .9 && t < 2.3;
    if (com) s += ret(X - 14, Y(0) - 16, 28, (y - Y(0) + 32) * vai(t, .85, 1), VERM, 9, `opacity="${n(.28 * (1 - vai(t, 2.4, 2.8)))}"`);
    s += txt(com ? (t < .9 ? '0' : '1') : feitos, 548, 48, 26, com ? ROSA : C.texto, 700, fim) + txt(com ? 'gesto' : 'cliques', 556, 48, 12, C.mudo, 500);
    return s + mouse(com && t < .9 ? mix(260, X, vai(t, .2, .8)) : X + 1, com && t < .9 ? mix(200, Y(0), vai(t, .2, .8)) : y, t, com ? [.9] : quando, preso);
  }

  // ------------------------------------------------------------ Aninhar
  function aninhar(t, com) {
    const feito = vai(t, 3.5, 4.3), ab = vai(t, .5, .85, solto) * (1 - vai(t, 3.1, 3.35)), cx = 50, cw = 540;
    let s = rotulo('Na timeline', 50, 30) + ret(30, 40, 580, 112, C.painel, 9, borda) + rotulo('Dentro do nest', 50, 208) + ret(30, 218, 580, 112, C.painel, 9, `${borda} stroke-dasharray="5 5"`);
    s += clipe(cx, 56, cw, 80, feito > .5 ? 'Nest 01' : 'Personagem', feito > .5 ? (com ? '#4a1719' : '#46464f') : C.clipe);
    s += g(clipe(cx, 234, cw, 80, 'Personagem'), feito, `translate(0 ${n((1 - feito) * -60)})`);
    ['Movimento', 'Efeitos', 'Keyframes'].forEach((m, i) => { const p = com ? 0 : vai(t, 3.7 + i * .16, 4.6 + i * .16), y = mix(94, 272, p) - Math.sin(p * Math.PI) * 14, x = cx + 12 + i * 104; s += ret(x, y, 96, 26, com && feito > .5 ? VERM : '#5a5a64', 13) + txt(m, x + 48, y + 17.5, 11.5, '#fff', 600, meio); });
    if (ab) {
      const h = com ? 176 : 118, y = 178 - h / 2, marca = com ? t > 1.75 : true;
      let j = ret(150, y, 340, h, '#232328', 10, 'stroke="#4a4a52"') + txt(com ? 'Aninhar' : 'Nested Sequence Name', 166, y + 24, 12, C.texto, 600) + ret(166, y + 36, 308, 24, '#131316', 5, borda) + txt('Nest 01', 176, y + 52, 11.5);
      if (com) j += [['Deixar todos os atributos no clipe', marca], ['Mover todos os atributos para a nova sequência', !marca]].map(([m, sim], i) => bola(174, y + 82 + i * 26, 6, 'none', `stroke="${sim ? VERM : C.mudo}" stroke-width="1.700"`) + (sim ? bola(174, y + 82 + i * 26, 3, VERM) : '') + txt(m, 190, y + 86 + i * 26, 11.5, sim ? '#fff' : C.mudo)).join('');
      j += ret(406, y + h - 36, 68, 25, com ? VERM : '#5a5a64', 12.5) + txt('OK', 440, y + h - 19, 11.5, '#fff', 600, meio);
      s += g(j, ab, `translate(0 ${n((1 - ab) * 10)})`);
      const ok = [440, y + h - 24], [x, yy] = com ? passeio(t, [[.6, 560, 330], [1.7, 175, y + 82], [2.1, 175, y + 82], [2.85, ...ok]]) : passeio(t, [[.8, 560, 330], [2.6, ...ok]]);
      s += g(mouse(x, yy, t, com ? [1.75, 2.95] : [2.95]), ab);
    }
    return s;
  }

  // ------------------------------------------------------------ Duplicar
  const forma = (x, y, p, com) => g(ret(-19, -19, 38, 38, p > .5 ? (com ? VERM : '#d8d8dd') : '#6d6d78', n(mix(19, 5, p))), 1, `translate(${x} ${y}) rotate(${n(p * 45)}) scale(${n(1 + Math.sin(p * Math.PI) * .25)})`);
  function duplicar(t, com) {
    const parte = com ? vai(t, 2.2, 3) : 0, muda = com ? vai(t, 3.9, 4.6) : vai(t, 1.5, 2.2), xa = mix(320, 185, parte), xb = mix(320, 455, parte);
    let s = rotulo('Na timeline', 50, 30) + ret(30, 40, 580, 118, C.painel, 9, borda) + rotulo('Sequências no projeto', 50, 210) + ret(30, 220, 580, 118, C.painel, 9, borda);
    s += linha(`M185 144C185 200 ${n(xa)} 180 ${n(xa)} 236`, '#5a5a64', 2) + linha(`M455 144C455 200 ${n(xb)} 180 ${n(xb)} 236`, parte > .5 ? VERM : '#5a5a64', 2);
    s += clipe(50, 54, 270, 90, 'Nest 01') + clipe(326, 54, 264, 90, parte > .5 ? 'Nest 01, cópia' : 'Nest 01', parte > .5 ? '#4a1719' : C.clipe);
    s += forma(185, 104, com ? 0 : muda, com) + forma(455, 104, muda, com);
    const caixa = (x, nome, p, viva) => ret(x - 95, 236, 190, 86, viva ? '#4a1719' : C.alto, 7, `stroke="${p > 0 && p < 1 ? '#fff' : viva ? VERM : '#44444c'}" stroke-width="1.500"`) + txt(nome, x - 83, 255, 11.5, C.texto, 500) + forma(x, 288, p, com);
    s += caixa(xa, 'Nest 01', com ? 0 : muda, false) + (parte ? g(caixa(xb, 'Nest 01, cópia', muda, true), parte * 2) : '');
    if (com) {
      const ab = vai(t, .95, 1.15) * (1 - vai(t, 2.1, 2.25));
      s += g(ret(400, 100, 178, 92, '#232328', 8, 'stroke="#4a4a52"') + ret(405, 130, 168, 26, t > 1.55 ? VERM : 'none', 5) + txt('Nest...', 418, 121, 11.5, C.mudo) + txt('Duplicar nest', 418, 147, 11.5, '#fff', 600) + txt('Rename...', 418, 176, 11.5, C.mudo), ab);
      s += mouse(...passeio(t, [[0, 600, 330], [.8, 400, 98], [1.15, 400, 98], [1.8, 500, 144], [2.6, 500, 144], [3.7, 470, 296]]), t, [.9, 1.95, 3.85]);
    } else s += mouse(...passeio(t, [[.2, 600, 340], [1.3, 336, 296]]), t, [1.45]);
    return s;
  }

  // ------------------------------------------------------------ Memória leve
  function memoria(t, com) {
    const limpa = lim((t - 1.1) / .45), volta = com ? lim((t - 1.6) / .4) : lim((t - 1.9) / 4.2) * .92, cols = 22, sono = com ? vai(t, 3.1, 3.8) : 0;
    let s = rotulo('RAM do Premiere', 50, 30) + ret(30, 40, 400, 170, C.painel, 9, borda) + rotulo('Parados, sem uso', 466, 30) + ret(446, 40, 164, 170, C.painel, 9, borda) + rotulo('Tocando a timeline', 50, 236) + ret(30, 246, 580, 92, C.painel, 9, borda);
    for (let i = 0; i < cols * 9; i++) { const c = i % cols, l = Math.floor(i / cols), tem = c / cols >= limpa || (i * 89 % (cols * 9)) / (cols * 9) < volta; s += ret(43 + c * 17.1, 52 + l * 16.6, 13.5, 13, tem ? (com ? VERM : '#8a8a94') : '#1f1f23', 3, tem ? `opacity="${n(.62 + (i * 31 % 10) * .038)}"` : ''); }
    if (limpa > 0 && limpa < 1) s += ret(41 + limpa * 376, 46, 4, 158, '#fff', 2);
    ['Painel fechado', 'Outro painel', 'After escondido'].forEach((m, i) => { const y = 54 + i * 49; s += g(ret(458, y, 140, 41, C.alto, 6) + txt(m, 468, y + 17, 11, C.texto, 500) + ret(468, y + 26, 120, 5, '#33333a', 2.5) + ret(468, y + 26, mix([92, 70, 112][i], 12, sono), 5, sono ? VERM : '#8a8a94', 2.5), 1 - sono * .35); });
    s += [[44, 150], [200, 110], [316, 190], [512, 84]].map(([x, w], i) => ret(x, 262, w, 34, i % 2 ? C.clipe : '#404049', 5) + ret(x, 300, w, 26, C.clipe2, 5)).join('');
    const engasga = !com && t > 1.3 && t < 5.6, passo = engasga ? 1.3 + Math.floor((t - 1.3) / .72) * .72 * .72 : com || t <= 1.3 ? t : 1.3 + 4.3 * .72 + (t - 5.6), x = 54 + passo * 74;
    s += linha(`M${n(x)} 254V330`, engasga ? '#fff' : com ? VERM : '#fff', 2) + `<path d="M${n(x - 6)} 250h12v7l-6 6-6-6Z" fill="${com ? VERM : '#fff'}"/>`;
    return s + g(ret(130, 106, 200, 36, '#232328', 18, 'stroke="#4a4a52"') + txt('Um programa limpou a RAM', 230, 128.5, 12, '#fff', 600, meio), vai(t, .85, 1.05) * (1 - vai(t, 2.1, 2.4)));
  }

  // ------------------------------------------------------------ Timeline leve
  function leve(t, com) {
    const mao = 1.9, fimT = com ? 2 : 4.1, gira = lim((t - .4) / (mao - .4)), pas = com ? 36 : 9, anda = Math.floor(lim((t - .4) / (fimT - .4)) * pas) / pas, corre = t > .4 && t < fimT, dx = anda * 620;
    let s = ret(30, 40, 116, 280, C.painel, 9, borda) + ret(58, 100, 60, 100, C.alto, 30, 'stroke="#55555d" stroke-width="2"') + linha('M88 100V118M88 152V160M58 160H118', '#55555d', 2) + ret(81, 118, 14, 34, '#0c0c0d', 7);
    for (let i = 0; i < 4; i++) { const y = 118 + ((i * 10 + gira * 150) % 40) - 3; if (y > 119 && y < 148) s += ret(83, y, 10, 3, gira > 0 && gira < 1 ? (com ? ROSA : '#fff') : C.mudo, 1.5); }
    s += txt(gira > 0 && gira < 1 ? 'Girando' : gira ? 'A mão parou' : 'Roda parada', 88, 236, 12, C.texto, 600, meio);
    const fila = com ? 0 : Math.round(Math.max(0, gira - anda) * 14); for (let i = 0; i < 7; i++) s += bola(61 + i * 9, 262, 3, i < fila ? '#fff' : '#2b2b31'); s += txt(com ? 'Sem fila' : 'Fila de giros', 88, 284, 11, C.mudo, 400, meio);
    let d = ''; for (let i = -1; i < 26; i++) { const x = 170 + i * 60 - dx; if (x < 100 || x > 640) continue; d += linha(`M${n(x)} 72v${i % 2 ? 6 : 11}`, '#55555d', 1.3); if (!(i % 2)) d += txt(`00:${String(i / 2 * 5 + 5).padStart(2, '0')}`, x + 5, 68, 10, C.mudo); }
    for (let f = 0; f < 4; f++) for (let i = 0, x = 170 - f * 43; i < 14; i++) { const w = 74 + (i * 53 + f * 31) % 110, a = x - dx; x += w + 5 + (f === 0 ? 46 : 0); if (a + w < 158 || a > 612) continue; d += ret(a, 94 + f * 55, w, 48, i % 5 === 2 ? (com ? '#7a1c1e' : '#5a5a64') : i % 2 ? C.clipe : '#404049', 5) + ret(a + 9, 104 + f * 55, w / 2.6, 5, C.texto, 2, 'opacity=".45"'); }
    s += ret(158, 40, 452, 280, C.painel, 9, borda) + `<clipPath id="demo-tl"><rect x="160" y="42" width="448" height="276" rx="8"/></clipPath><g clip-path="url(#demo-tl)">${d}</g>`;
    const atraso = corre && gira >= 1, parou = t >= fimT;
    return s + (atraso || parou ? ret(292, 330, 184, 24, atraso ? '#fff' : com ? VERM : '#33333a', 12) + txt(atraso ? 'Ainda andando sozinha' : com ? 'Parou junto com a mão' : 'Só agora parou', 384, 346, 11.5, atraso ? '#111' : '#fff', 600, meio) : '');
  }

  // ------------------------------------------------------------ Parenting
  function parenting(t, com) {
    const ini = com ? 2.6 : .7, q = Math.max(0, t - ini), forca = vai(q, 0, .5), a = Math.sin(q * 2.1) * forca, px = 195 + a * 78, py = 172 - Math.abs(Math.sin(q * 4.2)) * 22 * forca, rot = a * 16, preso = com && t > 2.1;
    const corpo = g(ret(-34, -44, 68, 78, '#d8d8dd', 24) + bola(-12, -14, 5, '#111') + bola(12, -14, 5, '#111') + linha('M-10 6q10 9 20 0', '#111', 3), 1, `translate(${n(px)} ${n(py)}) rotate(${n(rot)})`);
    const chapeu = ret(-40, -52, 80, 11, com ? VERM : '#77777f', 5) + ret(-24, -84, 48, 36, com ? VERM : '#77777f', 7) + ret(-24, -59, 48, 6, '#0c0c0d', 0, 'opacity=".5"');
    let s = ret(30, 16, 330, 210, C.painel, 9, borda) + '<clipPath id="demo-mon"><rect x="42" y="28" width="306" height="186" rx="5"/></clipPath>' + ret(42, 28, 306, 186, '#1a1a1e', 5) + `<g clip-path="url(#demo-mon)">${ret(42, 206, 306, 10, '#2b2b31')}${corpo}${g(chapeu, 1, preso ? `translate(${n(px)} ${n(py)}) rotate(${n(rot)})` : 'translate(195 172)')}</g>`;
    s += ret(372, 16, 238, 210, C.painel, 9, borda) + rotulo('Effect Controls: Chapéu', 388, 40) + ['Posição', 'Escala', 'Rotação'].map((m, i) => txt(m, 404, 68 + i * 26, 12, C.mudo) + bola(392, 64 + i * 26, 3, C.borda)).join('');
    const kx = 454, ky = 171, dedo = passeio(t, [[0, 560, 210], [.75, kx, ky], [.95, kx, ky], [1.95, 250, 308], [2.4, 250, 308], [3, 330, 346]]), puxa = com && t > .85 && t < 2.1;
    if (com) s += ret(382, 154, 218, 34, preso ? '#4a1719' : C.alto, 6, `stroke="${preso ? VERM : '#44444c'}"`) + txt('Parent', 394, 175.5, 12, '#fff', 600) + bola(kx, ky, 6.5, 'none', `stroke="${VERM}" stroke-width="2.200"`) + bola(kx, ky, 2.4, VERM) + txt(preso ? 'Personagem' : 'Nenhum', 476, 175.5, 12, preso ? '#fff' : C.mudo);
    else s += txt('Nenhuma ligação entre clipes', 394, 176, 12, C.mudo);
    s += ret(30, 238, 580, 106, C.painel, 9, borda) + clipe(44, 250, 500, 38, 'Chapéu', C.clipe, 'stroke="#fff" stroke-width="1.300"') + clipe(44, 294, 552, 38, 'Personagem', com && t > 1.6 ? '#7a1c1e' : '#404049');
    if (puxa) s += linha(`M${kx} ${ky}C${kx - 10} ${ky + 80} ${n(dedo[0] + 90)} ${n(dedo[1] + 10)} ${n(dedo[0])} ${n(dedo[1])}`, VERM, 3) + bola(...dedo, 5, VERM);
    return s + (com ? g(mouse(...dedo, t, [.85, 2.1], puxa), 1 - vai(t, 3, 3.4)) : '');
  }

  // ------------------------------------------------------------ textos
  const MODS = {
    'premiere-pro-theme': { cena: tema, dura: [2.6, 7.6], fala: 'Troca as cores do Premiere inteiro: painéis, timeline, menus e barra de título.', sem: 'Cinza com azul, e a barra de cima clara', com: 'Uma paleta pronta ou a sua, em tudo',
      passos: ['Ligue o Tema no painel PrimeMod', 'Escolha uma paleta', 'Quer outra cor? Monte a sua, cor por cor'] },
    'premiere-curvas': { cena: curvas, dura: [4.4, 7.3], fala: 'Põe um gráfico grande no Effect Controls, para você desenhar o ritmo do movimento.', sem: 'Só os pontos: o ritmo do movimento não aparece', com: 'Você puxa as alças e vê o ritmo mudar',
      passos: ['Selecione um clipe com keyframes', 'No Effect Controls, clique no botão de curva ou aperte F1', 'Puxe as alças. Ctrl+Z desfaz uma mudança por vez'] },
    'premiere-arrastar-faixas': { cena: faixas, dura: [5.6, 4], fala: 'Liga e desliga os botões de várias faixas com um arraste só.', sem: 'Um clique para cada faixa', com: 'Aperte no primeiro e puxe até o último',
      passos: ['Aperte o botão de uma faixa e segure', 'Puxe pela coluna: as outras ficam iguais à primeira', 'Vale para olho, cadeado, faixa alvo, sync, M e S'] },
    'premiere-aninhar': { cena: aninhar, dura: [5.6, 6], fala: 'Dá ao Nest a escolha do Pré-compor do After: o que fica no clipe e o que vai para dentro.', sem: 'Movimento, efeitos e keyframes vão para dentro do nest', com: 'Eles continuam no clipe, prontos para ajustar',
      passos: ['Botão direito no clipe e Nest, como sempre', 'Escolha deixar os atributos no clipe ou mover tudo', 'Confirme no OK'] },
    'premiere-duplicar-sequencia': { cena: duplicar, dura: [3.8, 6], fala: 'Faz uma cópia independente de um nest, sem sair da timeline.', sem: 'Mexer em um nest muda todos os iguais', com: 'Só a cópia muda; o original fica como estava',
      passos: ['Botão direito em um nest e Duplicar nest', 'O clipe fica no lugar, com efeitos e keyframes', 'Para a sequência aberta, use o menu do painel da timeline'] },
    'premiere-timeline-leve': { cena: leve, dura: [5.4, 4], fala: 'Corta trabalho repetido quando você rola ou dá zoom em sequências pesadas.', sem: 'Os giros fazem fila e a timeline continua sozinha', com: 'Ela para junto com a sua mão, no mesmo lugar',
      passos: ['Ligue o mod e role a timeline como sempre', 'A distância é a mesma, só some a espera', 'A reprodução do vídeo não muda'] },
    'premiere-memoria-leve': { cena: memoria, dura: [6.6, 5.6], fala: 'Mantém a RAM com quem está sendo usado.', sem: 'Um limpador esvazia o Premiere e ele volta engasgando', com: 'A memória volta na hora, e o que está parado adormece',
      passos: ['Ligue e esqueça: não há nada para clicar', 'Painéis parados acordam sozinhos quando você usa', 'Não aumenta a RAM do PC nem fecha programas'] },
    parenting: { cena: parenting, dura: [4.4, 7.4], nome: 'Parenting', icone: 'elo', fala: 'Um clipe segue o movimento de outro, como no After.', sem: 'O pai anda e o outro fica para trás', com: 'Puxe a corda até o pai e ele vai junto',
      passos: ['Instale o Gravador do Parenting e ligue Curvas', 'No gráfico, puxe a corda da linha Parent até o clipe pai', 'Soltar desfaz a ligação'] },
  };
  const quadro = (id, t, com) => MODS[id].cena(Math.max(0, t), !!com);

  // ------------------------------------------------------------ quem toca
  // Mostra "sem" e "com" em sequência e recomeça. Só gasta processador com a aba à vista e fora da pausa.
  function tocador(svg, avisa) {
    let id = '', com = false, t = 0, antes = 0, pedido = 0, pausado = matchMedia('(prefers-reduced-motion: reduce)').matches, aVista = false;
    const pinta = () => { if (!id) return; svg.innerHTML = quadro(id, t, com); avisa({ com, pausado, p: t / MODS[id].dura[+com] }); };
    function passa(agora) {
      pedido = 0; if (!aVista || pausado || !id) return;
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
  const api = { MODS, quadro, tocador, L, A };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.Demo = api;
})(typeof window !== 'undefined' ? window : globalThis);

// As cenas de cenas.js na aba Mods, com o texto de cada mod. cenas.js é cópia de modspremiere/docs/gifs/cenas.js.
'use strict';
(() => {
  const C = globalThis.Cenas, M = globalThis.Demo.MODS;
  // Mais de uma cena no mesmo mod: uma depois da outra.
  const junta = (nomes) => { const dura = [0, 1].map((k) => nomes.reduce((s, x) => s + C[x].dura[k], 0)); return { dura, f: (t, com) => { for (const x of nomes) { const d = C[x].dura[+com]; if (t < d || x === nomes[nomes.length - 1]) return C[x].f(t, com); t -= d; } } }; };
  const por = (id, cena, fala, sem, com, passos) => { const c = typeof cena === 'string' ? C[cena] : junta(cena); M['premiere-' + id] = { cena: c.f, dura: c.dura, fala, sem, com, passos }; };

  por('expressoes', 'expressoes', 'As expressões do After, em qualquer propriedade do Effect Controls.', 'Tremer ou repetir é keyframe por keyframe', 'Uma linha de texto treme, repete ou gira qualquer propriedade',
    ['Segure Alt e clique no cronômetro da propriedade', 'Escreva a expressão, ou escolha uma em Prontas, e aplique', 'Para mudar ou tirar, clique no = vermelho da linha']);
  por('texto-animado', 'texto-animado', 'Presets que animam letra por letra, com keyframes', 'O texto só anda inteiro, num bloco', 'Uma letra de cada vez',
    ['Clique no ícone do T, na linha do Text do Effect Controls, ou use o botão direito na timeline', 'Escolha uma entrada, uma saída ou um movimento contínuo. Em Bounce, dê um balanço à chegada', 'Dê curva aos keyframes In e Out, e cada letra anda por ela. Os outros ajustes ficam no Text Motion']);
  por('puppet', 'puppet', 'O Puppet do After, no monitor do Premiere.', 'A imagem é dura: só anda inteira', 'Pinos na imagem, e cada parte se mexe sozinha',
    ['Escolha um clipe e aperte o alfinete, embaixo das Ferramentas', 'No monitor, clique para pôr os pinos', 'Puxe um pino. Alt + clique tira; Esc desliga']);
  por('null-ajuste', 'null-e-ajuste', 'Move vários clipes de uma vez e pausa as camadas de ajuste enquanto você edita.', 'Cada clipe é movido sozinho', 'Um null move todos, e as camadas de ajuste pausam',
    ['Selecione os clipes e clique com o botão direito', 'Criar null de controle: mova o null e todos vão junto', 'Pausar camadas de ajuste deixa a prévia leve. Religue antes de exportar']);
  por('cor-automatica', 'cor-automatica', 'Dá a cada tipo de clipe a sua cor.', 'Tudo na mesma cor, um clipe parece o outro', 'Texto, nest, imagem, vídeo e áudio, cada um com a sua cor',
    ['O que você importar já entra com a cor do tipo', 'Para os clipes da timeline, botão direito e Colorir por tipo', 'As cores se escolhem no painel PrimeMod']);
  por('icones-faixas', 'icones-nas-faixas', 'Mostra no cabeçalho de cada faixa o que tem dentro dela.', 'V1, V2, A1, A2: o nome não diz o que tem dentro', 'Um ícone em cada faixa: texto, imagem, vídeo, voz, música, efeito',
    ['Ligue o mod: os ícones aparecem sozinhos', 'No áudio, o tipo sai do nome e da duração', 'Se ele errar, clique no ícone e escolha']);
  por('minimapa', 'minimapa', 'Põe a sequência inteira numa faixa fina, em cima da timeline.', 'Só dá para ver o pedaço que está na tela', 'A sequência inteira à vista, e um clique leva até lá',
    ['A faixa fica acima da régua da timeline', 'Clique num ponto para levar a agulha até lá', 'Arraste a área clara para rolar']);
  por('jl-cut', 'jl-cut', 'Move o corte só do vídeo ou só do som, e a animação de entrada vai junto.', 'Puxar o corte leva vídeo e som, e abre um buraco', 'Só o vídeo, ou só o som, passa por cima do vizinho',
    ['Alt + clique num clipe pega só o vídeo ou só o som; Alt + Shift + clique junta o vizinho', 'Arraste o corte entre os dois', 'A animação do começo do clipe acompanha o corte']);
  por('miniatura', 'miniatura', 'Mostra o quadro do ponto em que o mouse parou.', 'Para ver um quadro, é preciso levar a agulha', 'Pare o mouse e o quadro aparece, com a agulha no lugar',
    ['Pare o mouse em cima de um clipe da timeline', 'O quadro daquele ponto aparece, como no monitor', 'Mexeu o mouse, ele some']);
  por('selos-parent', 'selos-do-parent', 'Mostra na timeline quem segue quem pelo Parent.', 'Não dá para saber quem segue quem', 'Cada clipe ligado mostra o pai, ou quantos filhos tem',
    ['Ligue os clipes pelo Parent: os selos aparecem sozinhos', 'A corrente é o filho, com o nome do pai; os três pontos são o pai', 'A mesma cor é a mesma família']);
  por('alinhar', 'alinhar', 'Alinha e distribui clipes, como o painel Align do After.', 'Alinhar é digitar números até parecer certo', 'Bordas, centro e o mesmo espaço, em dois cliques',
    ['Selecione os clipes e clique com o botão direito', 'Em Alinhar e distribuir, escolha o lado', 'Um clipe se alinha com a tela; vários, entre eles']);
  por('inserir', 'inserir', 'O botão direito no espaço vazio da timeline passa a criar e importar coisas ali mesmo.', 'Criar o item no painel Projeto, achar e arrastar até o lugar', 'Botão direito no espaço vazio, e ele nasce ali',
    ['Clique com o botão direito num espaço vazio da timeline, entre os clipes ou depois deles', 'Criar aqui: camada de ajuste, null, cor, texto ou uma sequência nova', 'Importar aqui: o que você copiou, os últimos baixados, os últimos usados ou um arquivo do PC']);
  por('colar-arquivos', 'colar-arquivos', 'O Ctrl + V na timeline passa a aceitar o que você copiou fora do Premiere.', 'A imagem copiada precisa virar arquivo e ser importada', 'Ctrl + V, e ela já está na timeline',
    ['Copie uma imagem no navegador, um print ou arquivos de uma pasta', 'Clique na timeline e aperte Ctrl + V', 'Entra na agulha, na primeira faixa livre: nada é apagado']);
  por('raio-x', 'raio-x', 'Cronometra a sequência e aponta o que pesa.', 'A sequência trava, e não se sabe por quê', 'Uma lista dos clipes e efeitos que mais pesam',
    ['Pare o vídeo e clique com o botão direito num clipe', 'Raio-X do peso cronometra alguns quadros. Nada do projeto muda', 'Clique num item da lista para ir até ele']);
  por('menus', 'menus', 'Arruma o menu do botão direito e põe ícones nele.', 'Mais de 40 itens iguais, e muitos nem dá para usar', 'Com ícones, resumido, em grupos ou em colunas',
    ['Clique com o botão direito num clipe, como sempre', 'No painel PrimeMod, escolha como ele se arruma', 'Nenhuma opção se perde: o resto fica em Mais']);
  por('gestos-mouse', ['zoom-na-roda', 'arrastar-no-meio', 'agulha-no-clique'], 'Zoom, arrasto e agulha com o mouse, sem tecla nenhuma.', 'A roda só anda pela timeline', 'Zoom na roda, arraste no meio e agulha no clique',
    ['Gire a roda sobre a timeline para dar zoom', 'Segure o botão do meio e puxe para andar', 'Clique num clipe: a agulha vai até ali']);
  por('tocar-sempre', 'tocar-sem-parar', 'Clicar na timeline não para mais o vídeo.', 'O clique que leva a agulha para o vídeo', 'A agulha pula para o ponto e o vídeo continua',
    ['Dê play', 'Clique na timeline ou na régua: o vídeo segue dali', 'Para parar, espaço, como sempre']);
  por('timeline-suave', 'timeline-suave', 'A timeline desliza quando você rola ou dá zoom.', 'Cada clique da roda é um pulo', 'A timeline desliza até o lugar',
    ['Role ou dê zoom na timeline, como sempre', 'Em Movimento, escolha como ela parte e para', 'Se parecer lenta, diminua a Duração']);
  // O MultiCam Switch é de outra pessoa (parceiros.js). Fica aqui, e não em cenas.js, porque o README dos mods não tem GIF dele.
  const { VERM, PR, COR, vai, passeio, n, ret, txt, linha, mouse, clip, linhaDoTempo, monitor, balao, filme, foto, fundo, corpo, CAB, meio } = globalThis.Demo.PECAS;
  const coelho = (x, y, k) => `<g transform="translate(${n(x)} ${n(y)}) scale(${k})">${corpo()}</g>`;
  const CAMERAS = [(t) => filme(t), (t) => fundo('raios') + coelho(160, 112 + Math.sin(t * 5) * 5, 1.5), (t) => fundo('ondas') + coelho(90 + Math.sin(t * 2) * 12, 120, 1)];
  const MINI = [foto(''), foto(coelho(160, 112, 1.5), 'raios'), foto(coelho(90, 120, 1), 'ondas')], CORTES = [[0, 3], [3, 3.2], [6.2, 3.8]], ALTO = 206, PPS = 54;
  function multicam(t, com) {
    // Cada corte: quando é escolhido, quando a câmera é clicada e qual.
    const troca = com ? [null, [.9, 1.8, 1], [2.8, 3.7, 2]] : [null, [.9, 1.8, 1], null], cam = troca.map((c) => (com && c && t > c[1] ? c[2] : 0)), X = (s) => CAB + s * PPS;
    let sel = -1; troca.forEach((c, i) => { if (c && t > c[0]) sel = i; });
    const toca = com && t > 4.5, ag = toca ? Math.min(9.6, .3 + (t - 4.5) * 3.4) : sel < 0 ? 1.2 : CORTES[sel][0] + 1, aqui = CORTES.findIndex(([a, d]) => ag < a + d), qual = cam[aqui];
    if (toca) sel = -1;
    let s = ret(0, 0, 640, 360, '#000') + ret(0, 0, 216, ALTO - 4, PR.painel) + txt('Câmeras', 14, 22, 12, '#fff', 600);
    MINI.forEach((im, i) => { const y = 32 + i * 56, on = i === qual; s += ret(12, y, 192, 50, on ? '#3a1719' : PR.campo, 5, `stroke="${on ? VERM : PR.linha}" stroke-width="${on ? 2 : 1}"`) + `<svg x="18" y="${y + 6}" width="67" height="38" viewBox="0 0 64 36" preserveAspectRatio="xMidYMid slice">${im}</svg>` + txt(String(i + 1), 146, y + 33, 22, on ? '#fff' : PR.fraco, 700, meio); });
    s += monitor(220, 0, 420, ALTO - 4, CAMERAS[qual](t), ag);
    s += linhaDoTempo('mc', 0, ALTO, 640, 360 - ALTO, { agora: ag, pps: PPS, faixas: [['V1', 62], ['A1', 44]], agulha: ag * PPS, clipes: (y) => CORTES.map(([a, d], i) => clip(X(a), y.V1, d * PPS - 1, 61, 'gravação.mp4', COR.video, { foto: MINI[cam[i]], sel: i === sel })).join('') + ret(X(0), y.A1, 10 * PPS - 1, 43, COR.som, 2.5) + linha(`M${X(0)} ${y.A1 + 22}H${X(10)}`, COR.onda, 1) }).s;
    const c2 = [X(4.6), 300], c3 = [X(8), 300], b = (i) => [150, 57 + i * 56];
    s += com ? mouse(...passeio(t, [[0, 600, 190], [.8, ...c2], [1.1, ...c2], [1.7, ...b(1)], [2.1, ...b(1)], [2.7, ...c3], [3, ...c3], [3.6, ...b(2)], [4, ...b(2)], [4.8, 330, 190]]), t, [.9, 1.8, 2.8, 3.7])
      : mouse(...passeio(t, [[0, 600, 190], [.8, ...c2], [1.1, ...c2], [1.7, ...b(1)], [2.6, ...b(1)]]), t, [.9, 1.8]) + balao('Só a primeira câmera aparece', 430, 178, false, vai(t, 2, 2.2));
    return s + (toca ? balao('Cada corte na sua câmera', 430, 178, true, vai(t, 4.9, 5.1)) : '');
  }
  M['br.gpiason.duocam'] = { cena: multicam, dura: [3.2, 7.8], fala: 'Troca de câmera na timeline, em gravações MP4 com várias faixas de vídeo', sem: 'A gravação tem várias câmeras, e só a primeira aparece', com: 'Um clique na câmera, e o corte troca',
    passos: ['O instalador é do autor, e baixa mais 258 MB na primeira vez', 'Selecione um corte da gravação na timeline e clique na câmera', 'Repita nos outros cortes: cada um fica na câmera que você escolher'] };
})();

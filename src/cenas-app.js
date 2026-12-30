// As cenas de cenas.js na aba "O que muda", com o texto de cada mod. cenas.js é cópia de modspremiere/docs/gifs/cenas.js.
'use strict';
(() => {
  const C = globalThis.Cenas, M = globalThis.Demo.MODS;
  // Mais de uma cena no mesmo mod: uma depois da outra.
  const junta = (nomes) => { const dura = [0, 1].map((k) => nomes.reduce((s, x) => s + C[x].dura[k], 0)); return { dura, f: (t, com) => { for (const x of nomes) { const d = C[x].dura[+com]; if (t < d || x === nomes[nomes.length - 1]) return C[x].f(t, com); t -= d; } } }; };
  const por = (id, cena, fala, sem, com, passos) => { const c = typeof cena === 'string' ? C[cena] : junta(cena); M['premiere-' + id] = { cena: c.f, dura: c.dura, fala, sem, com, passos }; };

  por('expressoes', 'expressoes', 'As expressões do After, em qualquer propriedade do Effect Controls.', 'Tremer ou repetir é keyframe por keyframe', 'Uma linha de texto treme, repete ou gira qualquer propriedade',
    ['Segure Alt e clique no cronômetro da propriedade', 'Escreva a expressão, ou escolha uma em Prontas, e aplique', 'Para mudar ou tirar, clique no = vermelho da linha']);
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
  por('miniatura', 'miniatura', 'Mostra o quadro do ponto em que o mouse parou.', 'Para ver um quadro, é preciso levar a agulha', 'Pare o mouse e o quadro aparece, com a agulha no lugar',
    ['Pare o mouse em cima de um clipe da timeline', 'O quadro daquele ponto aparece, como no monitor', 'Mexeu o mouse, ele some']);
  por('selos-parent', 'selos-do-parent', 'Mostra na timeline quem segue quem pelo Parent.', 'Não dá para saber quem segue quem', 'Cada clipe ligado mostra o pai, ou quantos filhos tem',
    ['Ligue os clipes pelo Parent: os selos aparecem sozinhos', 'A corrente é o filho, com o nome do pai; os três pontos são o pai', 'A mesma cor é a mesma família']);
  por('alinhar', 'alinhar', 'Alinha e distribui clipes, como o painel Align do After.', 'Alinhar é digitar números até parecer certo', 'Bordas, centro e o mesmo espaço, em dois cliques',
    ['Selecione os clipes e clique com o botão direito', 'Em Alinhar e distribuir, escolha o lado', 'Um clipe se alinha com a tela; vários, entre eles']);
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
})();

// Extensões de outras pessoas que o PrimeMod mostra, com o crédito de quem fez. O código delas não está aqui: cada uma tem o
// próprio instalador, baixado de quem publica. O endereço e o SHA-256 ficam em primemod-app/src-tauri/src/parceiro.rs.
// O app tem uma cópia igual em primemod-app/src/parceiros.js.
'use strict';
(function (raiz) {
  const LISTA = [
    { id: 'br.gpiason.duocam', painel: 'br.gpiason.duocam.panel', nome: 'MultiCam Switch', versao: '5.0.0', desde: 26, licenca: 'GPL-3.0', icone: 'camera', grupo: 'edicao',
      resumo: 'Troca de câmera na timeline, em gravações MP4 com várias faixas de vídeo',
      usar: 'Selecione um corte da gravação na timeline e clique na câmera',
      instala: 'O instalador é do autor, e baixa mais 258 MB na primeira vez',
      autor: 'GPiason', arroba: '@GuiPiason', perfil: 'https://x.com/GuiPiason', projeto: 'GPiason/MultiCam-Switch', codigo: 'https://github.com/GPiason/MultiCam-Switch', baixar: 'https://github.com/GPiason/MultiCam-Switch/releases/tag/v5.0.0' },
  ];
  // ideias: só o que está registrado que veio de lá (AVISOS.md, LEIA.md e os pedidos do dono).
  // Os projetos que inspiraram o PrimeMod. O que veio de cada um, quando veio, está em AVISOS.md.
  const INSPIRA = [
    { id: 'better-premiere', nome: 'Better Premiere', autor: 'noa', arroba: '@noaeditor', perfil: 'https://x.com/noaeditor', codigo: 'https://plugins.noaeditor.pro/',
      ideias: ['J-Cut e L-Cut puxando o corte', 'Menu de preset de curvas'] },
    { id: 'zen-mods', nome: 'Zen Mods', autor: 'Zengane', arroba: '@Zengane_', perfil: 'https://x.com/Zengane_', codigo: 'https://zengane.gumroad.com/l/zenmods',
      ideias: ['Gráfico de curvas dentro do Effect Controls', 'Parenting arrastando um clipe até o outro', 'Painel de mods no Premiere'] },
    { id: 'timeline-tweaks', nome: 'Timeline Tweaks', autor: 'Hugo Mec', arroba: '@hugoeditor_', perfil: 'https://x.com/hugoeditor_', codigo: 'https://github.com/mechugo/timeline-tweaks',
      ideias: ['Zoom na roda do mouse', 'Agulha no clique', 'Arrastar a timeline com o botão do meio'] },
    { id: 'sinuosa', nome: 'Sinuosa', autor: 'Felix', arroba: '@Felyxeditor', perfil: 'https://x.com/Felyxeditor', codigo: 'https://github.com/FelyxArk/sinuosa',
      ideias: ['Tela das curvas', 'Base do Parenting', 'Linha do Parent e laço'] },
  ];
  // Quem abriu o caminho dos mods em programas da Adobe, antes de todos estes.
  const PIONEIROS = [
    { id: 'esc-mod-manager', nome: 'ESC Mod Manager', autor: 'Mikey', arroba: '@longlivemikey', perfil: 'https://x.com/longlivemikey', codigo: 'https://elementsupply.co/products/esc-mod-manager' },
  ];
  // Sem saber a versão do Premiere, não impede.
  const serve = (p, premiere) => !premiere || parseInt(premiere, 10) >= p.desde;
  const api = { LISTA, INSPIRA, PIONEIROS, serve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.Parceiros = api;
})(typeof window !== 'undefined' ? window : globalThis);

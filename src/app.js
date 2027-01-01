'use strict';
(function () {
  const { invoke } = window.__TAURI__.core, { listen } = window.__TAURI__.event;
  const $ = (s) => document.querySelector(s), tr = Idioma.t;  // os textos são escritos em português e traduzidos ao ir para a tela
  let e = null, ocupado = false, grava = '', postos = {}, ligados = {}, doMac = false;

  function el(tag, classe, texto) {
    const x = document.createElement(tag);
    if (tag === 'button') x.type = 'button';
    if (classe) x.className = classe;
    if (texto) x.textContent = tr(texto);
    return x;
  }
  function botao(texto, faz, classe) { const b = el('button', classe || 'menor', texto); b.disabled = ocupado || e.aberto; b.onclick = faz; return b; }
  // Notícia boa some sozinha, com tempo de ler; com o mouse em cima, espera. Erro fica até a pessoa clicar.
  let some = 0;
  function recado(t, tipo) {
    const p = $('#pe'), r = $('#recado'); clearTimeout(some); r.textContent = tr(t || ''); r.className = tipo || ''; p.className = tipo || 'indo'; p.hidden = !t;
    if (t && tipo === 'bom') some = setTimeout(sumir, 2500 + r.textContent.length * 60);
  }
  function sumir() { const p = $('#pe'); if (p.matches(':hover')) { some = setTimeout(sumir, 800); return; } p.classList.add('saindo'); some = setTimeout(() => { p.hidden = true; }, 220); }
  $('#pe').onclick = () => { if (!$('#pe').classList.contains('indo')) { clearTimeout(some); $('#pe').hidden = true; } };

  // Promessa com { sim, marcado }.
  function perguntar(titulo, texto, sim, marca) {
    const d = $('#pergunta'), l = d.querySelector('label');
    d.querySelector('h2').textContent = tr(titulo); d.querySelector('p').textContent = tr(texto); d.querySelector('[value=sim]').textContent = tr(sim);
    l.hidden = !marca; l.querySelector('span').textContent = tr(marca || ''); l.querySelector('input').checked = false;
    d.returnValue = ''; d.showModal();
    return new Promise((ok) => { d.onclose = () => ok({ sim: d.returnValue === 'sim', marcado: l.querySelector('input').checked }); });
  }

  // De cada mod, só o que aparece aqui. O resto é dele: "Base", no Alinhar, é a parte de baixo, e trocava o título da lista.
  function textosDosMods() {
    for (const m of e.mods) for (const l in m.idiomas) for (const k of [m.nome, m.resumo]) if (m.idiomas[l][k]) Idioma.por({ [l]: { [k]: m.idiomas[l][k] } });
    for (const f of e.ferramentas) Idioma.por(f.idiomas);
  }
  async function ler(buscar) {
    e = await invoke('estado', { buscar: !!buscar }); doMac = e.sistema === 'mac';
    await verParceiros(); await verLigados();
    textosDosMods();
    desenhar();
    if (e.recado) recado(e.recado, 'ruim');
  }
  // Extensões de outras pessoas: o app abre o instalador do autor, e o resto é com ele.
  // Os mods são só do Windows: no Mac não vem nenhum, e o botão não aparece.
  async function verLigados() { ligados = await invoke('ligados', { id: null, ligado: false }); }
  // Vale com o Premiere aberto: é a mesma escolha do painel, e o motor obedece na hora.
  async function ligar(m, v) {
    try { ligados = await invoke('ligados', { id: m.id, ligado: v }); recado(tr(m.nome) + ': ' + tr(v ? 'Ligado' : 'Desligado').toLowerCase(), 'bom'); } catch (x) { recado(String(x), 'ruim'); }
    desenhar();
  }
  function chave(m, onde) {
    const v = ligados[m.id].ligado, b = el('button', 'chave');
    b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(v)); b.setAttribute('aria-label', tr(m.nome)); b.title = tr(v ? 'Ligado' : 'Desligado'); b.disabled = ocupado;
    b.onclick = async () => { b.setAttribute('aria-checked', String(!v)); b.disabled = true; await ligar(m, !v); const n = document.querySelector(onde === 'lista' ? '#lista [data-chave="' + m.id + '"]' : '#cena-acao .chave'); if (n) n.focus({ preventScroll: true }); };
    if (onde === 'lista') b.dataset.chave = m.id;
    return b;
  }
  const parceiros = () => (doMac ? [] : Parceiros.LISTA); // o instalador deles é um .exe
  async function verParceiros() { for (const p of parceiros()) postos[p.id] = await invoke('parceiro', { id: p.id, oque: 'versao' }); }
  async function porParceiro(p) {
    if (ocupado) return;
    ocupado = true; recado('Baixando e conferindo…'); desenhar();
    let erro = '';
    try { await invoke('parceiro', { id: p.id, oque: 'instalar' }); } catch (x) { erro = String(x); }
    ocupado = false; desenhar();
    recado(erro || 'O instalador do ' + p.nome + ' abriu. Siga os passos nele', erro ? 'ruim' : 'bom');
  }
  function doOutro(p) {
    const v = postos[p.id], serve = Parceiros.serve(p, e.premiere);
    return { id: p.id, grupo: p.grupo, icone: p.icone, nome: p.nome, texto: p.resumo, alerta: serve ? '' : 'Precisa do Premiere ' + p.desde + ' ou mais novo', item: { versao: v, situacao: v ? 'ok' : 'ausente' }, nova: serve && !v ? p.versao : '', por: () => porParceiro(p),
      passos: serve && !v ? [p.instala, p.usar] : [p.usar], credito: p };
  }
  function credito(p) {
    const abre = (oque) => () => invoke('parceiro', { id: p.id, oque }).catch((x) => recado(String(x), 'ruim'));
    const a = el('button', 'autor', p.arroba), g = el('button', 'autor', p.projeto);
    a.title = p.perfil; a.onclick = abre('perfil'); g.title = p.codigo + ' (' + p.licenca + ')'; g.onclick = abre('codigo');
    return [tr('Criado por ' + p.autor), ' · ', a, ' · GitHub: ', g];
  }
  function inspirou(p) {
    const abre = (oque) => () => invoke('parceiro', { id: p.id, oque }).catch((x) => recado(String(x), 'ruim'));
    const l = el('div', 'item'), x = el('div', 'cresce'), c = el('small', '', 'Criado por ' + p.autor), a = el('button', 'autor', p.arroba), f = el('img', 'perfil'), n = el('button', 'autor', p.nome), b = el('b');
    a.title = p.perfil; a.onclick = abre('perfil'); n.title = p.codigo; n.onclick = abre('codigo');
    // A foto vem no app: a tela não acessa a rede.
    f.src = 'img/perfis/' + p.arroba.slice(1).toLowerCase().replace(/_$/, '') + '.webp'; f.alt = '';
    c.append(' · ', a); b.append(n); x.append(b, c); l.append(f, x);
    if (p.ideias) { const i = el('div', 'ideias'); i.append(...p.ideias.map((t) => el('span', '', t))); x.append(i); }
    return l;
  }
  // `fim` pode ser uma função, quando o que dizer depende do que o app respondeu.
  async function fazer(comeco, comando, dados, fim, cena) {
    if (ocupado) return;
    ocupado = true; recado(comeco); desenhar();
    let erro = '', foi;
    try { foi = await invoke(comando, dados); } catch (x) { erro = String(x); }
    ocupado = false; $('#barra').hidden = true;
    try { grava = await invoke('gravador'); await ler(); } catch (x) { erro = erro || String(x); }
    if (cena) { if (erro) Instala.fecha(); else await Instala.termina(...cena); }
    recado(erro || (typeof fim === 'function' ? fim(foi) : fim), erro ? 'ruim' : 'bom');
  }
  function instalar(ids, painel, um) {
    if (ocupado) return;
    const m = !painel && ids.length === 1 && e.mods.find((x) => x.id === ids[0]), onde = 'Abra o Premiere e vá em Window > Extensions > PrimeMod';
    const [vai, foi] = { ausente: ['Instalando', 'Instalado'], estragado: ['Consertando', 'Consertado'] }[m ? m.item.situacao : um ? 'ausente' : ''] || ['Atualizando', 'Atualizado'];
    const pede = ids.some((id) => { const x = e.mods.find((y) => y.id === id); return x && x.efeito; });
    Instala.comeca(vai + '…', (m ? m.nome : 'Baixando e conferindo cada arquivo') + (!pede ? '' : doMac ? '. O Mac vai pedir a sua senha' : '. O Windows pode pedir a permissão de administrador'));
    return fazer('Baixando e conferindo…', 'instalar', { ids, painel }, um ? 'Pronto. ' + onde : 'Tudo atualizado',
      m ? [foi, m.nome + ' ' + m.nova + (um && !doMac ? '. Ligue aqui na lista, ou no painel dentro do Premiere' : ''), true] : um ? ['Tudo pronto', 'Abra o Premiere e vá em\nWindow > Extensions > PrimeMod'] : ['Tudo atualizado', 'A versão anterior ficou guardada', true]);
  }

  // ------------------------------------------------------------ idioma

  const fixos = ['#aba-mods span', '#aba-creditos span', '#lado-sem span', '#lado-com span', '#uso h3', '#pergunta [value=""]'].map((s) => [$(s), $(s).textContent]);
  let nomes = () => {}; // os dos botões da janela, quando ela tem
  function falar(l) {
    Idioma.usar(l); document.documentElement.lang = l === 'pt' ? 'pt-BR' : l;
    for (const [x, t] of fixos) x.textContent = tr(t);
    const b = $('#idioma'); b.replaceChildren(Bandeiras.bandeira(l)); b.title = tr('Idioma') + ': ' + Idioma.LINGUAS.find((x) => x[0] === l)[1]; b.setAttribute('aria-label', b.title);
    $('#apoiar').title = tr('Apoiar o projeto'); $('#apoiar').setAttribute('aria-label', $('#apoiar').title);
    nomes(); $('#divisa').title = tr('Arraste para mudar a largura'); $('#divisa').setAttribute('aria-label', $('#divisa').title);
    if (e) { cenaDe = ''; desenhar(); }
  }
  // Na primeira vez não dá para fechar sem escolher, e cada idioma aparece com o próprio nome: ainda não se sabe qual a pessoa lê.
  // A escolha fica no registro, onde o painel dentro do Premiere também a lê.
  async function perguntarIdioma(primeira) {
    const d = $('#linguas'), o = d.querySelector('.opcoes'), agora = primeira ? Idioma.de(navigator.language) : Idioma.qual();
    // Vale o clique, e não o fechar: o aviso de janela fechada chega depois e pode cair na próxima pergunta.
    let foi; const escolha = new Promise((ok) => { foi = ok; });
    d.querySelector('h2').textContent = primeira ? 'Language · Idioma' : tr('Idioma');
    d.querySelector('p').textContent = tr(doMac ? 'Vale para este app. O que aparece dentro do Premiere segue o idioma dele' : 'Vale para este app e para o painel no Premiere. Os textos dentro do Premiere seguem o idioma dele', primeira ? agora : undefined);
    o.replaceChildren(...Idioma.LINGUAS.map(([l, nome]) => { const b = document.createElement('button'); b.type = 'button'; b.append(Bandeiras.bandeira(l), nome); b.lang = l; b.setAttribute('aria-pressed', String(l === agora)); b.onclick = () => { foi(l); d.close(); }; return b; }));
    d.oncancel = (v) => { if (primeira) v.preventDefault(); };
    // Esc duas vezes fecha mesmo assim, no Chromium: na primeira vez, pergunta de novo.
    d.onclose = () => { if (d.open) return; if (primeira) d.showModal(); else foi(''); };
    d.showModal(); o.querySelector('[aria-pressed=true]').focus();
    const l = await escolha; d.onclose = null; if (!l) return;
    falar(l);
    try { await invoke('idioma', { novo: l }); } catch (x) { recado(String(x), 'ruim'); }
  }
  // A página só diz o nome do serviço: os endereços ficam em lib.rs. O valor e a mensagem a pessoa escreve lá, no site dele.
  const APOIOS = { livepix: ['LivePix', 'Pix, para quem está no Brasil', 'livepix.svg'], kofi: ['Ko-fi', 'Cartão ou PayPal, de qualquer país', 'kofi.png'] };
  let apoios = [];
  function apoiar() {
    const d = $('#apoio'), ordem = Idioma.qual() === 'pt' ? apoios : [...apoios].reverse();
    d.querySelector('h2').textContent = tr('Apoiar o projeto'); d.querySelector('p').textContent = tr('O PrimeMod é de graça. Se ele te ajuda, você pode mandar um valor e uma mensagem');
    const x = d.querySelector('form button'); x.replaceChildren(Icones.icone('limpar')); x.title = tr('Fechar'); x.setAttribute('aria-label', x.title);
    d.querySelector('.opcoes').replaceChildren(...ordem.map((q) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = q;
      const m = el('span', 'marca'), i = document.createElement('img'), t = el('span', 'diz'); i.src = COELHO.replace('coelho-joia.webp', APOIOS[q][2]); i.alt = APOIOS[q][0];
      m.append(i); t.append(el('span', '', APOIOS[q][1]), Icones.icone('abre')); b.append(m, t);
      b.onclick = async () => { d.close(); try { await invoke('apoiar', { onde: q }); } catch (x) { recado(String(x), 'ruim'); } };
      return b;
    }));
    d.showModal(); d.querySelector('.opcoes button').focus({ focusVisible: false });
  }
  // Clicar no coelho: ele fecha os olhos, dá um pop e apita. Cada clique recomeça, sem empilhar som.
  let pato = null, abreOlhos = 0;
  const COELHO = $('#apoio .coelho').src, pisca = new Image(); pisca.src = COELHO.replace('joia', 'pisca');
  $('#apoio .coelho').onclick = (v) => {
    const c = v.currentTarget;
    if (!pato) { pato = new Audio(COELHO.replace('img/coelho-joia.webp', 'som/rubber_duck.mp3')); pato.volume = .1; }
    pato.currentTime = 0; pato.play().catch(() => {});
    c.src = pisca.src; clearTimeout(abreOlhos); abreOlhos = setTimeout(() => { c.src = COELHO; }, 300);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const a of c.getAnimations()) if (a.id === 'pop') a.cancel();
    c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03, 1.12)', offset: .35 }, { transform: 'scale(1.01, .95)', offset: .7 }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out', id: 'pop' });
  };
  $('#apoiar').append(Icones.icone('coracao')); $('#apoiar').onclick = apoiar;
  $('#idioma').onclick = () => perguntarIdioma(false);

  // ------------------------------------------------------------ peças

  function mais(itens) {
    const c = el('span', 'mais'), b = el('button', '', '⋯');
    b.setAttribute('aria-label', tr('Mais opções')); b.setAttribute('aria-haspopup', 'menu'); b.disabled = ocupado || e.aberto;
    b.onclick = (v) => {
      v.stopPropagation();
      const ja = c.querySelector('.menu'); fechar(); if (ja) return;
      const m = el('div', 'menu' + (b.getBoundingClientRect().bottom > innerHeight - 140 ? ' cima' : ''));
      m.setAttribute('role', 'menu');
      for (const [t, f] of itens) { const i = el('button', '', t); i.setAttribute('role', 'menuitem'); i.onclick = f; m.append(i); }
      c.append(m); m.firstChild.focus();
    };
    c.append(b);
    return c;
  }
  function fechar() { document.querySelectorAll('.menu').forEach((m) => m.remove()); }
  addEventListener('click', fechar);
  addEventListener('keydown', (v) => { if (v.key === 'Escape') fechar(); });

  function secao(corpo, nome, icone, linhas, grupo) {
    if (!linhas.length) return;
    const s = el('section', 'secao' + (grupo ? ' ' + grupo : '')), h = el('h2', '', nome), q = el('div', 'quadra');
    h.prepend(Icones.icone(icone)); q.append(...linhas); s.append(h, q); corpo.append(s);
  }

  // ------------------------------------------------------------ tela

  // Só fica de fora de verdade o mod que não serve em nenhum Premiere daqui. Com vários instalados, diz em quais não serve.
  const semUso = (m) => m.premiere === 'nao' || m.premiere === 'testar';
  const alertaDe = (m) => (m.item.situacao === 'estragado' ? 'Arquivos incompletos ou trocados' + (m.efeito ? ', ou falta o efeito dele' : '') : /nao$/.test(m.premiere) ? 'Não funciona no Premiere ' + m.fora : m.premiere ? 'Ainda não testado no Premiere ' + m.fora : '');

  async function porMod(m) {
    if (semUso(m) && m.item.situacao === 'ausente') {
      const r = await perguntar(m.nome, m.premiere === 'nao' ? `Este mod não funciona no Premiere ${m.fora} e ficaria desligado.` : `Este mod ainda não foi testado no Premiere ${m.fora}. No painel, ele só liga se você confirmar.`, 'Instalar mesmo assim');
      if (!r.sim) return;
    }
    instalar([m.id], false, true);
  }
  async function tirar(m) {
    const r = await perguntar('Remover ' + m.nome + '?', 'As suas escolhas ficam guardadas para se você instalar de novo.' + (m.efeito ? ' O efeito dele sai junto, com a permissão de administrador: nos projetos que já o usam, o Premiere vai dizer que ele falta.' : ''), 'Remover');
    if (r.sim) fazer('Removendo…', 'remover', { id: m.id }, m.nome + ' removido');
  }
  const volta = (nome, id, item) => (item.anterior ? [['Voltar para a ' + item.anterior, () => fazer('Voltando…', 'voltar', { id }, nome + ' voltou para a ' + item.anterior)]] : []);

  function desenhar() {
    const c = $('#avisos'), p = e.painel;
    c.textContent = '';
    $('#premiere').textContent = ''; if (e.premiere) $('#premiere').append(Icones.icone('premiere'), e.premieres.length > 1 ? e.premieres.map((v) => v.split('.').slice(0, 2).join('.')).join(' · ') : e.premiere);
    if (e.aberto) { const a = el('div', 'aviso'); a.append(Icones.icone('premiere'), el('span', '', 'Feche o Premiere para instalar, atualizar ou remover')); c.append(a); }
    else if (!e.premiere) { const a = el('div', 'aviso'); a.append(Icones.icone('premiere'), el('span', '', 'Não achei o Premiere neste computador. Dá para instalar assim mesmo: ele encontra tudo quando abrir')); c.append(a); }

    // Quem ainda não tem nada leva tudo que serve no Premiere dele; quem já escolheu, só o que mudou.
    const primeira = p.situacao === 'ausente' && e.mods.every((m) => m.item.situacao === 'ausente');
    const levar = e.mods.filter((m) => m.nova && !(semUso(m) && m.item.situacao === 'ausente') && (primeira || m.item.situacao !== 'ausente'));
    const n = levar.length + (e.painel_novo ? 1 : 0);
    const levarTudo = () => instalar(levar.map((m) => m.id), !!e.painel_novo, primeira);
    // Fechado no X, ou com só parte dos mods, o convite vira um botão discreto no topo da lista. As atualizações não têm X.
    const todos = e.mods.filter((m) => m.nova && !(semUso(m) && m.item.situacao === 'ausente')), convida = primeira && !semConvite;
    tudoDepois = !convida && (n && primeira || todos.some((m) => m.item.situacao === 'ausente')) ? () => instalar(todos.map((m) => m.id), !!e.painel_novo, primeira) : null;
    if (n && !(primeira && semConvite) && (primeira || n > 0 && (e.painel_novo || levar.length > 1))) {
      const d = el('div', 'destaque'), x = el('div', 'cresce');
      x.append(el('b', '', primeira ? 'Instalar o PrimeMod' : n === 1 ? 'Há uma atualização' : 'Há ' + n + ' atualizações'), el('small', '', primeira ? (doMac ? 'O painel, com as ferramentas que funcionam no Mac' + (levar.length ? ', e os efeitos' : '') : `O painel e ${levar.length} ${levar.length === 1 ? 'mod' : 'mods'}. Cada um só liga quando você quiser`) : 'A versão de agora fica guardada, se quiser voltar'));
      d.append(x, botao(primeira ? 'Instalar tudo' : 'Atualizar tudo', levarTudo, 'menor forte'));
      if (primeira) {
        const f = el('button', 'dispensa'); f.append(Icones.icone('limpar')); f.title = tr('Fechar'); f.setAttribute('aria-label', f.title);
        f.onclick = () => { semConvite = true; try { localStorage.setItem('sem-convite', '1'); } catch (x) { /* vale até fechar */ } desenhar(); $('#lista [aria-current=true]').focus({ preventScroll: true }); };
        d.append(f);
      }
      c.append(d);
    }
    if (e.app) { const d = el('div', 'destaque'), x = el('div', 'cresce'); x.append(el('b', '', 'PrimeMod ' + e.app), el('small', '', 'Versão nova deste app. Ele fecha e abre de novo')); d.append(x, botao('Atualizar o app', () => fazer('Baixando o app…', 'atualizar_app', {}, 'Abrindo o instalador'))); c.append(d); }

    if (!e.mods.length) c.append(el('p', 'nota', 'Clique em Procurar atualizações para ver os mods'));

    const parado = ['ausente', 'desenvolvimento'].includes(p.situacao);
    // O painel entra sozinho junto com o primeiro mod (nucleo.rs, instalar). Antes disso não há o que escolher sobre ele.
    itens = primeira ? [] : [{ id: 'painel', grupo: 'outros', icone: 'premiere', nome: 'Painel no Premiere', item: p, nova: e.painel_novo, por: () => instalar([], true, p.situacao === 'ausente'),
      texto: { ausente: 'Ainda não instalado', desenvolvimento: 'Ligado à pasta do projeto: o app não mexe nele', estragado: 'O Premiere o abriria vazio', ok: doMac ? 'Onde ficam o Parenting e as outras ferramentas, cada uma com o seu botão' : 'Onde você liga, desliga e ajusta os mods' }[p.situacao],
      alerta: p.situacao === 'estragado' ? 'Arquivos incompletos ou trocados' : e.modo ? 'Este painel ainda não tem assinatura: o app ligou no Premiere o modo que aceita extensões assim. Ao remover, ele volta a ser como era' : '', opcoes: volta('O painel', null, p) }];
    // O Parenting vem no painel; o que se instala à parte é o gravador dele.
    const g = { id: 'parenting', grupo: 'edicao', icone: Demo.MODS.parenting.icone, nome: Demo.MODS.parenting.nome, item: { situacao: p.situacao !== 'ausente' && grava === 'sim' ? 'ok' : 'ausente' }, opcoes: [] };
    if (p.situacao !== 'ausente' && grava === 'sim') g.opcoes = [['Remover', () => fazer('Removendo…', 'por_gravador', { tirar: true }, 'Gravador removido')]];
    else {
      g.alerta = grava === 'antigo' ? 'Precisa do Premiere 25.6 ou mais novo' : grava === 'sem-cc' ? 'Precisa do aplicativo Creative Cloud. O resto funciona sem ele' : '';
      if (grava === 'nao' || (grava === 'sim' && p.situacao === 'ausente')) {
        g.nova = 'gravador'; g.nota = 'Só para usar o Parenting. Entra pelo instalador da Adobe';
        g.por = async () => {
          if (p.situacao === 'ausente') await instalar([], true, true);
          if (e.painel.situacao !== 'ausente' && grava === 'nao') await fazer('Instalando pelo Creative Cloud…', 'por_gravador', { tirar: false }, (r) => (r === 'abriu' ? 'O Creative Cloud abriu. Aceite por lá' : 'Gravador instalado'));
        };
      }
    }
    itens.push(g);
    for (const [grupo] of Icones.GRUPOS) itens.push(...e.mods.filter((m) => Icones.doMod(m).grupo === grupo).map((m) => ({ id: m.id, grupo, icone: Icones.doMod(m).icone, nome: m.nome, texto: m.resumo, alerta: alertaDe(m), item: m.item, nova: m.nova, mudou: m.mudou, por: () => porMod(m),
      opcoes: ['ausente', 'desenvolvimento'].includes(m.item.situacao) ? [] : [...volta(m.nome, m.id, m.item), ['Remover', () => tirar(m)]] })), ...parceiros().filter((x) => x.grupo === grupo).map(doOutro));
    if (doMac && e.ferramentas.length) c.append(el('p', 'nota', 'No Mac o painel traz: ' + ['Parenting', ...e.ferramentas.map((f) => tr(f.nome))].join(', ') + '. Os outros mods são só para Windows'));
    removerTudo = parado ? null : async () => {
      const r = await perguntar('Remover o PrimeMod?', 'Saem o painel e todos os mods. Os seus projetos não mudam.' + e.mods.filter((m) => m.efeito && m.item.situacao !== 'ausente').map((m) => ` O efeito do ${m.nome} também sai, com a permissão de administrador, e os projetos que o usam ficam sem ele.`).join('') + (grava === 'sim' ? ' Remova antes o gravador do Parenting.' : ''), 'Remover tudo', 'Apagar também as minhas escolhas');
      if (r.sim) fazer('Removendo…', 'remover_tudo', { escolhas: r.marcado }, 'PrimeMod removido');
    };
    const k = $('#creditos'); k.textContent = ''; secao(k, 'Pioneiro dos mods em apps da Adobe', 'bandeira', Parceiros.PIONEIROS.map(inspirou)); secao(k, 'Ideias de mods inspiradas em', 'coracao', Parceiros.INSPIRA.map(inspirou)); secao(k, 'Mods de outros autores', 'peca', parceiros().map(inspirou));
    desenharLista(); desenharCena();
  }

  // ------------------------------------------------------------ a lista e o mod escolhido

  // cenaDe: de quem é a animação que está no palco. Muda junto com o escolhido, e se esvazia para ela ser escrita de novo.
  let semConvite = false; try { semConvite = localStorage.getItem('sem-convite') === '1'; } catch (x) { /* mostra o convite */ }
  let itens = [], removerTudo = null, tudoDepois = null, escolhido = '', cenaDe = '', eraCom = null;
  const toca = Demo.tocador($('#palco svg'), ({ com, pausado, p }) => {
    $(com ? '#lado-com i' : '#lado-sem i').style.transform = `scaleX(${p})`; $(com ? '#lado-sem i' : '#lado-com i').style.transform = 'scaleX(0)';
    const b = $('#pausa'), rot = tr(pausado ? 'Continuar' : 'Pausar'); if (b.getAttribute('aria-label') !== rot) { b.setAttribute('aria-label', tr(rot)); b.className = pausado ? 'parado' : ''; }
    if (com === eraCom) return;
    eraCom = com; $('#lado-sem').setAttribute('aria-pressed', !com); $('#lado-com').setAttribute('aria-pressed', com);
    $('#cena-legenda').textContent = tr(Demo.MODS[cenaDe][com ? 'com' : 'sem']); $('#cena-legenda').className = com ? 'com' : '';
  });
  // Lá não há a linha Parent das Curvas: o vínculo é feito no painel.
  const NO_MAC = ['Instale o Gravador do Parenting', 'No painel PrimeMod, selecione o clipe pai e clique em Usar o selecionado', 'Selecione os outros clipes e clique em Fazer os selecionados seguirem'];
  const MARCAS = { ok: ['✓', 'Instalado'], nova: ['↑', 'Atualizar'], estragado: ['!', 'Precisa de conserto'] };
  function escolher(id) { if (escolhido === id) return; escolhido = id; desenharLista(true); desenharCena(); $('#cena').scrollTop = 0; }
  function desenharLista(mostrar) {
    const l = $('#lista'), onde = l.scrollTop, foco = document.activeElement && document.activeElement.dataset.id;
    // Abre num mod, que tem animação para mostrar.
    if (!itens.some((m) => m.id === escolhido)) escolhido = (itens.find((m) => !['painel', 'parenting'].includes(m.id)) || itens[itens.length - 1]).id;
    l.textContent = '';
    if (tudoDepois) { const t = botao('Instalar tudo', tudoDepois, 'tudo'); if (e.aberto) t.title = tr('Feche o Premiere para instalar'); l.append(t); }
    for (const [g, nome] of Icones.GRUPOS) {
      const daqui = itens.filter((m) => m.grupo === g); if (!daqui.length) continue;
      const s = el('div', g); s.append(el('h3', '', nome));
      for (const m of daqui) {
        const b = el('button'), tem = m.item.situacao !== 'ausente', marca = m.item.situacao === 'estragado' ? 'estragado' : tem ? (m.nova ? 'nova' : 'ok') : '';
        b.dataset.id = m.id; b.setAttribute('aria-current', m.id === escolhido); if (tem) b.className = 'posto';
        b.append(Icones.icone(m.icone || 'peca'), el('span', 'cresce', m.nome));
        // Com a chave ao lado já se vê que está instalado: a marca fica para quem precisa de alguma coisa.
        if (marca && !(marca === 'ok' && ligados[m.id])) { const i = el('i', marca, MARCAS[marca][0]); i.title = tr(MARCAS[marca][1]); i.setAttribute('aria-label', i.title); i.setAttribute('role', 'img'); b.append(i); }
        b.onclick = () => escolher(m.id);
        if (!ligados[m.id]) { s.append(b); continue; }
        if (!ligados[m.id].ligado) b.classList.add('apagado');
        const q = el('div', 'linha'); q.append(b, chave(m, 'lista')); s.append(q);
      }
      l.append(s);
    }
    // O app já procura sozinho; este é para quem não quer esperar. Só lê, então vale com o Premiere aberto.
    const b = el('button', 'texto', 'Procurar atualizações'); b.id = 'buscar'; b.disabled = ocupado || procurando; b.onclick = procurar; l.append(b);
    if (removerTudo) l.append(botao('Remover o PrimeMod', removerTudo, 'texto'));
    l.scrollTop = onde;
    if (foco) { const b = l.querySelector('[data-id="' + foco + '"]'); if (b) b.focus({ preventScroll: true }); }
    if (mostrar) l.querySelector('[aria-current=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  // As mesmas frases do painel. Desligar e ligar de novo tenta outra vez.
  const SEGURO = { queda: 'Desligado por segurança: o Premiere caiu dentro dele', cedo: 'Desligado por segurança: o Premiere fechou logo depois de carregá-lo' };
  function desenharCena() {
    const m = itens.find((x) => x.id === escolhido), d = Demo.MODS[m.id], a = $('#cena-acao'), s = m.item.situacao, passos = (d ? (doMac && m.id === 'parenting' ? NO_MAC : d.passos) : m.passos || []).filter((x) => !m.credito || !m.item.versao || x !== m.credito.instala);
    $('#cena').hidden = false; $('#cena-nome').textContent = tr(m.nome); $('#cena-fala').textContent = tr(d ? d.fala : m.texto);
    const alerta = m.alerta || SEGURO[(ligados[m.id] || {}).seguro] || ''; $('#cena-alerta').textContent = tr(alerta); $('#cena-alerta').hidden = !alerta;
    $('#mostra').hidden = !d; $('#uso').hidden = !passos.length; $('#passos').replaceChildren(...passos.map((x) => el('li', '', x)));
    $('#cena-credito').replaceChildren(...(m.credito ? credito(m.credito) : m.nota ? [tr(m.nota)] : []));
    verMudou(m, s);
    a.textContent = '';
    if (m.item.versao) a.append(el('span', 'versao', m.nova && s === 'ok' ? m.item.versao + ' → ' + m.nova : m.item.versao));
    if (m.por && m.nova) { const b = botao({ ausente: 'Instalar', estragado: 'Consertar' }[s] || 'Atualizar', m.por, 'menor forte'); if (e.aberto) b.title = tr('Feche o Premiere para instalar'); a.append(b); }
    else if (s !== 'ausente' && (s === 'estragado' || !ligados[m.id])) a.append(el('span', 'versao', s === 'estragado' ? 'Precisa de conserto' : 'Instalado'));
    if (ligados[m.id]) { const v = ligados[m.id].ligado; a.append(el('span', 'versao' + (v ? ' vale' : ''), v ? 'Ligado' : 'Desligado'), chave(m)); }
    if (m.opcoes && m.opcoes.length) a.append(mais(m.opcoes));
    if (cenaDe !== (d ? m.id : '')) { cenaDe = d ? m.id : ''; eraCom = null; if (d) toca.abrir(m.id); }
    animar();
  }
  // Só a versão que a pessoa tem, ou a que vai receber. Quem ainda não tem o mod não quer saber o que mudou nele.
  function verMudou(m, situacao) {
    const u = m.mudou, t = u && situacao !== 'ausente' && u.versao === (m.nova || m.item.versao) && (u.textos[Idioma.qual()] || u.textos.en || u.textos.pt) || [];
    $('#mudou').hidden = !t.length; $('#mudou').className = m.nova ? 'nova' : ''; $('#mudou h3').textContent = t.length ? tr('O que mudou na ' + u.versao) : '';
    // Já vêm no idioma da pessoa: não passam pelo tradutor.
    $('#mudou ul').replaceChildren(...t.map((x) => { const i = document.createElement('li'); i.textContent = x; return i; }));
  }
  const animar = () => toca.ver(!!cenaDe && !$('#corpo').hidden && !document.hidden);
  // ------------------------------------------------------------ prévia ao passar o mouse

  const E = $('#espia'), parada = matchMedia('(prefers-reduced-motion: reduce)');
  let espiado = '', pediu = 0, inicio = 0, volta1 = 0, desenho = null, eraQ = '';
  function quadroDaEspia(agora) {
    if (!espiado) return;
    const dura = Demo.MODS[espiado].dura[1];
    // Os recortes de cada cena têm nome fixo na página: com o mesmo nome, esta usaria os da cena grande.
    const q = Demo.quadro(espiado, parada.matches ? dura - .05 : (agora - inicio) / 1000 % dura, true).replace(/(id="|url\(#|href="#)(demo-|mini|img-)/g, '$1espia-$2');
    if (q !== eraQ) desenho.innerHTML = eraQ = q;
    volta1 = parada.matches ? 0 : requestAnimationFrame(quadroDaEspia);
  }
  function espiar(b) {
    const id = b.dataset.id, aberta = !E.hidden; cancelAnimationFrame(volta1);
    if (!desenho) { const s = E.querySelector('svg'); s.innerHTML = Demo.IMAGENS.replace(/id="img-/g, 'id="espia-img-') + '<g></g>'; desenho = s.lastElementChild; }
    espiado = id; eraQ = ''; inicio = performance.now(); E.querySelector('p').textContent = tr(Demo.MODS[id].com); E.hidden = false;
    const r = b.getBoundingClientRect(), topo = $('#topo').offsetHeight + 6;
    E.style.left = Math.min($('#lista').getBoundingClientRect().right + 8, innerWidth - E.offsetWidth - 8) + 'px';
    E.style.top = Math.max(topo, Math.min(r.top + r.height / 2 - E.offsetHeight / 2, innerHeight - E.offsetHeight - 8)) + 'px';
    if (!aberta) toca.ver(false); // duas animações ao mesmo tempo pesam à toa
    quadroDaEspia(inicio);
  }
  function largarEspia() { clearTimeout(pediu); if (!espiado) return; espiado = ''; cancelAnimationFrame(volta1); E.hidden = true; animar(); }
  $('#lista').addEventListener('mouseover', (v) => {
    const b = v.target.closest('[data-id]'); clearTimeout(pediu);
    // O escolhido já está grande ali ao lado, e na janela estreita a lista fica em cima, sem lugar para ela.
    if (!b || b.dataset.id === escolhido || !Demo.MODS[b.dataset.id] || v.buttons || innerWidth <= 640) return largarEspia();
    if (b.dataset.id === espiado) return;
    if (espiado) espiar(b); else pediu = setTimeout(() => { if (b.isConnected && !document.querySelector('dialog[open]')) espiar(b); }, 160);
  });
  $('#lista').addEventListener('mouseleave', largarEspia); $('#lista').addEventListener('scroll', largarEspia); $('#lista').addEventListener('click', largarEspia); addEventListener('blur', largarEspia);

  // ------------------------------------------------------------ largura da lista

  const D = $('#divisa'), NORMAL = 206, MENOR = 150, MAIOR = 380;
  // O que a pessoa escolheu fica guardado; numa janela pequena vale só o que cabe, e a escolha volta quando ela cresce.
  let largura = NORMAL; try { largura = Number(localStorage.getItem('lista')) || NORMAL; } catch (x) { /* fica a de sempre */ }
  function medir(nova, guarda) {
    if (nova) largura = Math.round(Math.max(MENOR, Math.min(MAIOR, nova)));
    const cabe = Math.max(MENOR, Math.min(largura, innerWidth - 40 - 18 - 300));
    $('#ver').style.setProperty('--lista', cabe + 'px'); D.setAttribute('aria-valuenow', cabe);
    if (guarda) try { localStorage.setItem('lista', largura); } catch (x) { /* vale até fechar */ }
  }
  D.setAttribute('aria-valuemin', MENOR); D.setAttribute('aria-valuemax', MAIOR);
  D.onpointerdown = (v) => {
    if (v.button) return;
    const folga = v.clientX - $('#lista').getBoundingClientRect().right; D.setPointerCapture(v.pointerId); D.classList.add('puxando');
    D.onpointermove = (w) => medir(w.clientX - folga - $('#lista').getBoundingClientRect().left);
    D.onlostpointercapture = () => { D.onpointermove = null; D.classList.remove('puxando'); medir(0, true); };
  };
  D.ondblclick = () => medir(NORMAL, true);
  D.onkeydown = (v) => { const p = { ArrowLeft: -10, ArrowRight: 10 }[v.key]; if (p) { v.preventDefault(); medir(largura + p, true); } };
  addEventListener('resize', () => medir()); medir();

  // ------------------------------------------------------------ barra da janela

  const jan = window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow();
  if (jan && !/Mac/.test(navigator.platform)) {
    $('#janela').hidden = false;
    $('#jan-min').onclick = () => jan.minimize(); $('#jan-max').onclick = () => jan.toggleMaximize(); $('#jan-fechar').onclick = () => jan.close();
    let cheia = null;
    const ver = async () => { const c = await jan.isMaximized(); if (c === cheia) return; cheia = c; $('#jan-max path').setAttribute('d', c ? 'M.5 2.500h7v7h-7zM2.500 2.500v-2h7v7h-2' : 'M.5.500h9v9h-9z'); nomes(); };
    nomes = () => { for (const [b, t] of [['min', 'Minimizar'], ['max', cheia ? 'Restaurar' : 'Maximizar'], ['fechar', 'Fechar']]) $('#jan-' + b).setAttribute('aria-label', tr(t)); };
    addEventListener('resize', ver); ver();
    // Com uma pergunta aberta o resto da tela não recebe o mouse, e a janela ficaria presa: quem clica no fundo acerta o próprio <dialog>.
    const noTopo = (v) => v.target.tagName === 'DIALOG' && v.clientY < $('#topo').offsetHeight && !v.button;
    const qual = (v) => [...$('#janela').children].find((b) => { const r = b.getBoundingClientRect(); return v.clientX >= r.left && v.clientX < r.right; });
    addEventListener('mousedown', (v) => { if (noTopo(v) && !qual(v)) jan.startDragging(); });
    addEventListener('click', (v) => { if (noTopo(v)) { const b = qual(v); if (b) b.click(); } });
  } else if (!jan) $('#janela').hidden = false; // na prévia, só para ver

  const ABAS = { mods: 'corpo', creditos: 'creditos' };
  function aba(qual) { for (const a in ABAS) { $('#' + ABAS[a]).hidden = a !== qual; $('#aba-' + a).setAttribute('aria-selected', a === qual); } animar(); }
  for (const [a, i] of [['mods', 'peca'], ['creditos', 'coracao']]) $('#aba-' + a).prepend(Icones.icone(i));
  for (const a in ABAS) $('#aba-' + a).onclick = () => { if (e) aba(a); };
  $('#abas').onkeydown = (v) => { if (v.key === 'ArrowLeft' || v.key === 'ArrowRight') { const t = [...$('#abas').children], b = t[t.indexOf($('#abas [aria-selected=true]')) + (v.key === 'ArrowLeft' ? -1 : 1)]; if (b) { b.click(); b.focus(); } } };
  $('#lado-sem').onclick = () => toca.lado(false); $('#lado-com').onclick = () => toca.lado(true); $('#pausa').onclick = $('#palco').onclick = () => toca.pausar();
  document.addEventListener('visibilitychange', animar);

  listen('andamento', ({ payload: [feito, total] }) => { Instala.andamento(feito, total); $('#barra').hidden = false; $('#barra i').style.width = (total ? feito / total * 100 : 0) + '%'; });
  let procurando = false, procurou = 0;
  async function procurar() {
    if (procurando || ocupado) return;
    procurando = true; $('#buscar').disabled = true; recado('Procurando…');
    try { await ler(true); if (!e.recado) recado(e.mods.some((m) => m.nova && m.item.situacao !== 'ausente') || (e.painel_novo && e.painel.situacao !== 'ausente') ? '' : 'Tudo atualizado', 'bom'); } catch (x) { recado(String(x), 'ruim'); }
    procurando = false; procurou = Date.now(); $('#buscar').disabled = ocupado;
  }
  // Quem deixa o app aberto também fica sabendo: ao voltar para ele, uma vez por hora, sem recado se falhar.
  addEventListener('focus', async () => {
    const parado = () => e && !ocupado && !document.querySelector('.menu, dialog[open]');
    if (!parado() || procurando || !procurou || Date.now() - procurou < 3600000) return;
    procurando = true; procurou = Date.now();
    try { const n = await invoke('estado', { buscar: true }); if (parado() && !n.recado) { e = n; textosDosMods(); } } catch (x) { /* tenta na próxima hora */ }
    procurando = false; if (parado()) desenhar();
  });
  // O instalador do autor corre à parte: ao voltar para cá, vê se já entrou.
  addEventListener('focus', async () => { if (!e || ocupado || document.querySelector('.menu, dialog[open]')) return; const era = JSON.stringify([postos, ligados]); try { await verParceiros(); await verLigados(); } catch (x) { return; } if (JSON.stringify([postos, ligados]) !== era) desenhar(); });
  // Só para perceber que o Premiere abriu ou fechou; menu ou pergunta aberta não some por causa disso.
  setInterval(async () => { if (!e || ocupado || document.hidden || document.querySelector('.menu, dialog[open]')) return; try { const n = await invoke('estado', { buscar: false }); if (!ocupado && n.aberto !== e.aberto) { e = n; textosDosMods(); desenhar(); } } catch (x) { /* tenta de novo */ } }, 4000);
  (async () => {
    grava = await invoke('gravador'); doMac = (await invoke('estado', { buscar: false })).sistema === 'mac';
    apoios = await invoke('apoiar', { onde: null }); $('#apoiar').hidden = !apoios.length;
    const l = await invoke('idioma', { novo: null });
    if (Idioma.vale(l)) falar(l); else { await perguntarIdioma(true); if (apoios.length) apoiar(); }   // só na primeira vez
    await ler(true); procurou = Date.now();
  })().catch((x) => recado(String(x), 'ruim'));
})();

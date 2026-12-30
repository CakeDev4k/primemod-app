'use strict';
(function () {
  const { invoke } = window.__TAURI__.core, { listen } = window.__TAURI__.event;
  const $ = (s) => document.querySelector(s);
  let e = null, ocupado = false, grava = '';

  function el(tag, classe, texto) {
    const x = document.createElement(tag);
    if (tag === 'button') x.type = 'button';
    if (classe) x.className = classe;
    if (texto) x.textContent = texto;
    return x;
  }
  function botao(texto, faz, classe) { const b = el('button', classe || 'menor', texto); b.disabled = ocupado || e.aberto; b.onclick = faz; return b; }
  function recado(t, tipo) { $('#recado').textContent = t || ''; $('#recado').className = tipo || ''; $('#pe').hidden = !t; }

  // Promessa com { sim, marcado }.
  function perguntar(titulo, texto, sim, marca) {
    const d = $('#pergunta'), l = d.querySelector('label');
    d.querySelector('h2').textContent = titulo; d.querySelector('p').textContent = texto; d.querySelector('[value=sim]').textContent = sim;
    l.hidden = !marca; l.querySelector('span').textContent = marca || ''; l.querySelector('input').checked = false;
    d.returnValue = ''; d.showModal();
    return new Promise((ok) => { d.onclose = () => ok({ sim: d.returnValue === 'sim', marcado: l.querySelector('input').checked }); });
  }

  async function ler(buscar) {
    e = await invoke('estado', { buscar: !!buscar });
    desenhar();
    if (e.recado) recado(e.recado, 'ruim');
  }
  async function fazer(comeco, comando, dados, fim, cena) {
    if (ocupado) return;
    ocupado = true; recado(comeco); desenhar();
    let erro = '';
    try { await invoke(comando, dados); } catch (x) { erro = String(x); }
    ocupado = false; $('#barra').hidden = true;
    try { grava = await invoke('gravador'); await ler(); } catch (x) { erro = erro || String(x); }
    if (cena) { if (erro) Instala.fecha(); else await Instala.termina(...cena); }
    recado(erro || fim, erro ? 'ruim' : 'bom');
  }
  function instalar(ids, painel, um) {
    if (ocupado) return;
    const m = !painel && ids.length === 1 && e.mods.find((x) => x.id === ids[0]), onde = 'Abra o Premiere e vá em Window > Extensions > PrimeMod';
    const [vai, foi] = { ausente: ['Instalando', 'Instalado'], estragado: ['Consertando', 'Consertado'] }[m ? m.item.situacao : um ? 'ausente' : ''] || ['Atualizando', 'Atualizado'];
    const pede = ids.some((id) => { const x = e.mods.find((y) => y.id === id); return x && x.efeito; });
    Instala.comeca(vai + '…', (m ? m.nome : 'Baixando e conferindo cada arquivo') + (pede ? '. O Windows pode pedir a permissão de administrador' : ''));
    return fazer('Baixando e conferindo…', 'instalar', { ids, painel }, um ? 'Pronto. ' + onde : 'Tudo atualizado',
      m ? [foi, m.nome + ' ' + m.nova + (um ? '. Ligue no painel, dentro do Premiere' : ''), true] : um ? ['Tudo pronto', 'Abra o Premiere e vá em\nWindow > Extensions > PrimeMod'] : ['Tudo atualizado', 'A versão anterior ficou guardada', true]);
  }

  // ------------------------------------------------------------ peças

  function mais(itens) {
    const c = el('span', 'mais'), b = el('button', '', '⋯');
    b.setAttribute('aria-label', 'Mais opções'); b.setAttribute('aria-haspopup', 'menu'); b.disabled = ocupado || e.aberto;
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

  function linha({ icone, nome, texto, alerta, item, nova, por, opcoes, demo }) {
    const l = el('div', 'item'), q = el('span', 'quadro' + (['ok', 'desenvolvimento'].includes(item.situacao) ? ' posto' : '')), x = el('div', 'cresce');
    q.append(Icones.icone(icone)); x.append(el('b', '', nome), el('small', '', texto));
    if (alerta) x.append(el('small', 'alerta', alerta));
    l.append(q, x);
    if (demo) { const b = el('button', 'ver', 'Ver'); b.setAttribute('aria-label', 'Ver o que muda com ' + nome); b.onclick = () => { escolher(demo); aba(true); }; l.append(b); }
    if (item.versao) l.append(el('span', 'versao', nova && item.situacao === 'ok' ? item.versao + ' → ' + nova : item.versao));
    if (por && nova) { const b = botao({ ausente: 'Instalar', estragado: 'Consertar' }[item.situacao] || 'Atualizar', por, 'menor' + (item.situacao === 'ausente' ? '' : ' forte')); b.setAttribute('aria-label', b.textContent + ' ' + nome); l.append(b); }
    if (opcoes && opcoes.length) l.append(mais(opcoes));
    return l;
  }
  function secao(corpo, nome, icone, linhas) {
    if (!linhas.length) return;
    const s = el('section', 'secao'), h = el('h2', '', nome), q = el('div', 'quadra');
    h.prepend(Icones.icone(icone)); q.append(...linhas); s.append(h, q); corpo.append(s);
  }

  // ------------------------------------------------------------ tela

  const v2 = () => e.premiere.split('.').slice(0, 2).join('.');
  const alertaDe = (m) => (m.item.situacao === 'estragado' ? 'Arquivos incompletos ou trocados' + (m.efeito ? ', ou falta o efeito dele' : '') : m.premiere === 'nao' ? 'Não funciona no Premiere ' + v2() : m.premiere === 'testar' ? 'Ainda não testado no Premiere ' + v2() : '');

  async function porMod(m) {
    if (m.premiere && m.item.situacao === 'ausente') {
      const r = await perguntar(m.nome, m.premiere === 'nao' ? `Este mod não funciona no Premiere ${v2()} e ficaria desligado.` : `Este mod ainda não foi testado no Premiere ${v2()}. No painel, ele só liga se você confirmar.`, 'Instalar mesmo assim');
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
    const c = $('#corpo'), onde = c.scrollTop, p = e.painel;
    c.textContent = '';
    $('#premiere').textContent = e.premiere ? 'Premiere ' + e.premiere : '';
    $('#buscar').disabled = ocupado;
    if (e.aberto) { const a = el('div', 'aviso'); a.append(Icones.icone('aviso'), el('span', '', 'Feche o Premiere para instalar, atualizar ou remover')); c.append(a); }

    // Quem ainda não tem nada leva tudo que serve no Premiere dele; quem já escolheu, só o que mudou.
    const primeira = p.situacao === 'ausente' && e.mods.every((m) => m.item.situacao === 'ausente');
    const levar = e.mods.filter((m) => m.nova && !(m.premiere && m.item.situacao === 'ausente') && (primeira || m.item.situacao !== 'ausente'));
    const n = levar.length + (e.painel_novo ? 1 : 0);
    if (n && (primeira || n > 0 && (e.painel_novo || levar.length > 1))) {
      const d = el('div', 'destaque'), x = el('div', 'cresce');
      x.append(el('b', '', primeira ? 'Instalar o PrimeMod' : n === 1 ? 'Há uma atualização' : 'Há ' + n + ' atualizações'), el('small', '', primeira ? `O painel e ${levar.length} ${levar.length === 1 ? 'mod' : 'mods'}. Cada um só liga quando você quiser` : 'A versão de agora fica guardada, se quiser voltar'));
      d.append(x, botao(primeira ? 'Instalar tudo' : 'Atualizar tudo', () => instalar(levar.map((m) => m.id), !!e.painel_novo, primeira), 'menor forte'));
      c.append(d);
    }
    if (e.app) { const d = el('div', 'destaque'), x = el('div', 'cresce'); x.append(el('b', '', 'PrimeMod ' + e.app), el('small', '', 'Versão nova deste app. Ele fecha e abre de novo')); d.append(x, botao('Atualizar o app', () => fazer('Baixando o app…', 'atualizar_app', {}, 'Abrindo o instalador'))); c.append(d); }

    const base = [linha({ icone: 'janela', nome: 'Painel', item: p, nova: e.painel_novo, por: primeira ? null : () => instalar([], true, p.situacao === 'ausente'),
      texto: { ausente: 'Ainda não instalado', desenvolvimento: 'Ligado à pasta do projeto: o app não mexe nele', estragado: 'O Premiere o abriria vazio', ok: 'Onde você liga, desliga e ajusta os mods' }[p.situacao],
      alerta: p.situacao === 'estragado' ? 'Arquivos incompletos ou trocados' : '', opcoes: volta('O painel', null, p) })];
    if (p.situacao !== 'ausente') {
      const g = linha({ demo: 'parenting', icone: 'elo', nome: 'Gravador do Parenting', item: { situacao: grava === 'sim' ? 'ok' : 'ausente' }, texto: grava === 'sim' ? 'Instalado' : grava === 'sem-cc' ? 'Precisa do aplicativo Creative Cloud. O resto funciona sem ele' : 'Só para usar o Parenting. Entra pelo instalador da Adobe',
        opcoes: grava === 'sim' ? [['Remover', () => fazer('Removendo…', 'por_gravador', { tirar: true }, 'Gravador removido')]] : [] });
      if (grava === 'nao') g.append(botao('Instalar', () => fazer('Instalando pelo Creative Cloud…', 'por_gravador', { tirar: false }, 'Gravador instalado')));
      base.push(g);
    }
    if (e.mods.length || p.situacao !== 'ausente') secao(c, 'Base', 'peca', base);
    else c.append(el('p', 'vazio', 'Clique em Procurar atualizações para ver os mods'));
    for (const [g, nome, icone] of Icones.GRUPOS) secao(c, nome, icone, e.mods.filter((m) => Icones.doMod(m).grupo === g).map((m) => linha({
      demo: Demo.MODS[m.id] ? m.id : '', icone: Icones.doMod(m).icone, nome: m.nome, texto: m.resumo, alerta: alertaDe(m), item: m.item, nova: m.nova, por: () => porMod(m),
      opcoes: m.item.situacao === 'ausente' || m.item.situacao === 'desenvolvimento' ? [] : [...volta(m.nome, m.id, m.item), ['Remover', () => tirar(m)]] })));

    if (['ok', 'estragado'].includes(p.situacao)) c.append(botao('Remover o PrimeMod', async () => {
      const r = await perguntar('Remover o PrimeMod?', 'Saem o painel e todos os mods. Os seus projetos não mudam.' + e.mods.filter((m) => m.efeito && m.item.situacao !== 'ausente').map((m) => ` O efeito do ${m.nome} também sai, com a permissão de administrador, e os projetos que o usam ficam sem ele.`).join('') + (grava === 'sim' ? ' Remova antes o gravador do Parenting.' : ''), 'Remover tudo', 'Apagar também as minhas escolhas');
      if (r.sim) fazer('Removendo…', 'remover_tudo', { escolhas: r.marcado }, 'PrimeMod removido');
    }, 'texto'));
    c.scrollTop = onde;
    desenharVer();
  }

  // ------------------------------------------------------------ o que muda

  let escolhido = '', eraCom = null;
  const toca = Demo.tocador($('#palco svg'), ({ com, pausado, p }) => {
    $(com ? '#lado-com i' : '#lado-sem i').style.transform = `scaleX(${p})`; $(com ? '#lado-sem i' : '#lado-com i').style.transform = 'scaleX(0)';
    const b = $('#pausa'), rot = pausado ? 'Continuar' : 'Pausar'; if (b.getAttribute('aria-label') !== rot) { b.setAttribute('aria-label', rot); b.className = pausado ? 'parado' : ''; }
    if (com === eraCom) return;
    eraCom = com; $('#lado-sem').setAttribute('aria-pressed', !com); $('#lado-com').setAttribute('aria-pressed', com);
    $('#cena-legenda').textContent = Demo.MODS[escolhido][com ? 'com' : 'sem']; $('#cena-legenda').className = com ? 'com' : '';
  });
  // Só o que a lista oferece; o Parenting não é um mod, vem no painel. Mod sem cena fica só na aba Mods.
  const comCena = () => [...Icones.GRUPOS.flatMap(([g]) => e.mods.filter((m) => Icones.doMod(m).grupo === g && Demo.MODS[m.id])), { id: 'parenting', nome: Demo.MODS.parenting.nome, icone: Demo.MODS.parenting.icone }];
  function escolher(id) {
    if (escolhido !== id) { escolhido = id; eraCom = null; const d = Demo.MODS[id]; $('#cena-fala').textContent = d.fala; $('#passos').replaceChildren(...d.passos.map((x) => el('li', '', x))); $('#cena').scrollTop = 0; toca.abrir(id); }
    desenharVer();
  }
  function desenharVer() {
    if (!e) return;
    const todos = comCena(), foco = document.activeElement && document.activeElement.dataset.id;
    if (!todos.some((m) => m.id === escolhido)) return escolher(todos[0].id);
    $('#lista').replaceChildren(...todos.map((m) => { const b = el('button'); b.dataset.id = m.id; b.setAttribute('aria-current', m.id === escolhido); b.append(Icones.icone(m.icone || 'peca'), el('span', '', m.nome)); b.onclick = () => escolher(m.id); return b; }));
    if (foco) { const b = $('#lista [data-id="' + foco + '"]'); if (b) b.focus(); }
    $('#lista [aria-current=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const m = todos.find((x) => x.id === escolhido), a = $('#cena-acao'); $('#cena-nome').textContent = m.nome; a.textContent = '';
    if (!m.item) a.append(el('span', 'versao', 'Vem no painel'));
    else if (m.item.situacao === 'ausente') { if (m.nova) { const b = botao('Instalar', () => porMod(m), 'menor forte'); if (e.aberto) b.title = 'Feche o Premiere para instalar'; a.append(b); } }
    else a.append(el('span', 'versao', m.item.situacao === 'estragado' ? 'Precisa de conserto' : 'Instalado'));
  }
  function aba(ver) { $('#corpo').hidden = ver; $('#ver').hidden = !ver; $('#aba-mods').setAttribute('aria-selected', !ver); $('#aba-ver').setAttribute('aria-selected', ver); toca.ver(ver && !document.hidden); }
  $('#aba-mods').onclick = () => aba(false); $('#aba-ver').onclick = () => { if (e) aba(true); };
  $('#abas').onkeydown = (v) => { if (v.key === 'ArrowLeft' || v.key === 'ArrowRight') { const b = $(v.key === 'ArrowLeft' ? '#aba-mods' : '#aba-ver'); b.click(); b.focus(); } };
  $('#lado-sem').onclick = () => toca.lado(false); $('#lado-com').onclick = () => toca.lado(true); $('#pausa').onclick = () => toca.pausar();
  document.addEventListener('visibilitychange', () => toca.ver(!$('#ver').hidden && !document.hidden));

  listen('andamento', ({ payload: [feito, total] }) => { Instala.andamento(feito, total); $('#barra').hidden = false; $('#barra i').style.width = (total ? feito / total * 100 : 0) + '%'; });
  $('#buscar').onclick = async () => { recado('Procurando…'); try { await ler(true); if (!e.recado) recado(e.mods.some((m) => m.nova && m.item.situacao !== 'ausente') || (e.painel_novo && e.painel.situacao !== 'ausente') ? '' : 'Nada novo', 'bom'); } catch (x) { recado(String(x), 'ruim'); } };
  // Só para perceber que o Premiere abriu ou fechou; menu ou pergunta aberta não some por causa disso.
  setInterval(async () => { if (!e || ocupado || document.hidden || document.querySelector('.menu, dialog[open]')) return; try { const n = await invoke('estado', { buscar: false }); if (!ocupado && n.aberto !== e.aberto) { e = n; desenhar(); } } catch (x) { /* tenta de novo */ } }, 4000);
  (async () => { grava = await invoke('gravador'); await ler(true); })().catch((x) => recado(String(x), 'ruim'));
})();

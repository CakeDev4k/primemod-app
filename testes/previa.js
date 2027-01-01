// A tela de verdade com um app de mentira. ?caso=nova|em-dia|aberto|dev|erro (sem nada: há atualizações)
// &sistema=mac: o app no Mac. &premieres=14.9.0,24.0.0,27.0.1: quais Premieres o PC tem; vazio, nenhum.
(async () => {
  const caso = new URLSearchParams(location.search).get('caso') || '', espera = (ms) => new Promise((f) => setTimeout(f, ms)), ouve = {};
  const M = [['premiere-pro-theme', 'Tema', 'Cores prontas ou o seu próprio tema', 'aparencia', 'paleta', '1.3.0'], ['premiere-curvas', 'Curvas', 'Gráfico dentro do Effect Controls', 'edicao', 'curva', '0.1.1'], ['premiere-arrastar-faixas', 'Arrastar nas faixas', 'Liga e desliga vários botões da timeline de uma vez, clicando e arrastando', 'edicao', 'faixas', '0.1.0'], ['premiere-duplicar-sequencia', 'Duplicar sequência e nest', 'No menu do painel da timeline, e no botão direito de um nest', 'edicao', 'duplicar', '0.1.0'], ['premiere-memoria-leve', 'Memória leve', 'Menos RAM parada e menos engasgos', 'desempenho', 'memoria', '0.1.0'], ['premiere-aninhar', 'Aninhar como no After', 'A janela do Pré-compor: deixar os atributos no clipe ou mover tudo para dentro', 'edicao', 'aninhar', '0.1.1'], ['premiere-timeline-leve', 'Timeline leve', 'Pula redesenhos repetidos da timeline', 'desempenho', 'raio', '0.3.0'], ['premiere-puppet', 'Puppet', 'Um botão nas Ferramentas: clique em pontos da imagem no monitor e puxe, como o Puppet do After', 'edicao', 'elo', '0.1.0', 'PuppetPrime']];
  const it = (versao, situacao, anterior = '') => ({ versao, situacao, anterior }), nova = caso === 'nova', dia = caso === 'em-dia' || caso === 'dev';
  const q = new URLSearchParams(location.search), mac = q.get('sistema') === 'mac', ps = (q.get('premieres') ?? '27.0.1').split(',').filter(Boolean);
  const e = { premiere: ps[ps.length - 1] || '', premieres: ps, sistema: mac ? 'mac' : 'windows', ferramentas: mac ? ['Alinhar textos', 'Aninhar como no After', 'Duplicar sequência e nest'].map((nome) => ({ nome, idiomas: {} })) : [], modo: mac && !nova, aberto: caso === 'aberto', recado: caso === 'erro' ? 'Não consegui baixar. Confira a internet e tente de novo' : '', app: caso ? '' : '0.2.0',
    painel: nova ? it('', 'ausente') : caso === 'dev' ? it('0.3.0', 'desenvolvimento') : it('0.3.0', 'ok', '0.2.0'), painel_novo: nova ? '0.4.0' : dia ? '' : '0.4.0',
    mods: M.map(([id, nome, resumo, grupo, icone, v, efeito = ''], i) => ({ efeito, id, nome, resumo, autor: 'a', grupo, icone, premiere: i === 6 ? 'nao' : i === 2 ? 'testar' : i === 5 && ps.length > 1 ? 'parte' : '', fora: i === 5 ? '14.9' : '27.0', item: nova || i === 2 ? it('', 'ausente') : it(i === 0 && !dia ? '1.2.0' : v, i === 1 && !dia ? 'estragado' : 'ok', i === 0 ? '1.1.0' : ''), nova: nova || i === 2 || (!dia && i < 2) ? v : '' })) };
  // O que mudou: num que vai atualizar, num em dia e num que a pessoa não tem, onde não aparece.
  for (const i of [0, 2, 3]) if (e.mods[i]) e.mods[i].mudou = { versao: M[i][5], textos: { pt: ['Ctrl + V funciona com qualquer painel do Premiere em foco', 'Cola também quando outro programa pega a tecla antes', 'Arquivo .avif, que o Premiere não abre, é avisado na hora em vez de travar'], en: ['Ctrl + V works with any Premiere panel in focus', 'It also pastes when another program grabs the key first'] } };
  // ?tudo: todos os mods do projeto, com a pasta Extensões servida por inteiro.
  if (new URLSearchParams(location.search).has('tudo')) { (0, eval)(await (await fetch('/modspremiere/bin/mods/catalogo.js')).text()); e.mods = window.CATALOGO.map((m, i) => ({ ...m, efeito: '', premiere: '', nova: i % 3 ? '' : '9.0.0', item: i % 4 ? it(m.versao, 'ok') : it('', 'ausente') })); }
  if (mac) e.mods = [['efeito-puppet', 'Puppet Prime', 'Efeito: deforma a imagem puxando pinos no monitor', 'alfinete', 'PuppetPrime'], ['efeito-texto', 'Text Motion', 'Efeito: anima o texto letra por letra', 'linhas', 'TextMotion']]
    .map(([id, nome, resumo, icone, efeito]) => ({ id, nome, resumo, autor: 'a', grupo: 'edicao', icone, efeito, premiere: '', fora: '', item: nova ? it('', 'ausente') : it('0.1.0', 'ok'), nova: nova ? '0.1.0' : '' }));
  // As fotos dos créditos são postas pela tela, com caminho a partir de src.
  new MutationObserver(() => { for (const i of document.querySelectorAll('img[src^="img/"]')) i.src = '../src/' + i.getAttribute('src'); }).observe(document, { childList: true, subtree: true });
  window.chamou = []; const luz = { 'premiere-pro-theme': true, 'premiere-curvas': 2 };
  window.__TAURI__ = { event: { listen: (n, f) => { ouve[n] = f; } }, core: { invoke: async (n, d) => {
    if (n === 'estado') return JSON.parse(JSON.stringify(e));
    // Um ligado, e um que o motor desligou por segurança.
    if (n === 'ligados') { if (d.id) { window.chamou.push([n, d]); luz[d.id] = d.ligado; } return mac ? {} : Object.fromEntries(e.mods.filter((m) => m.item.situacao !== 'ausente').map((m) => [m.id, { ligado: !!luz[m.id], seguro: !d.id && luz[m.id] === 2 ? 'queda' : '' }])); }
    if (n === 'idioma') { if (d.novo) { window.lingua = d.novo; window.chamou.push([n, d]); } return window.lingua ?? (new URLSearchParams(location.search).get('idioma') || ''); }
    if (n === 'apoiar' && !d.onde) return ['livepix', 'kofi'];
    if (n === 'parceiro' && d.oque === 'versao') return window.parceiro || (dia ? '5.0.0' : '');
    if (n === 'gravador') return q.get('gravador') || (nova ? 'sem-cc' : 'nao');
    window.chamou.push([n, d]);
    if (n === 'parceiro') return '';
    for (let i = 0; i <= 10; i++) { ouve.andamento({ payload: [i, 10] }); await espera(60); }
    if (caso === 'erro') throw 'mod.dll chegou diferente do que a lista diz. Nada foi mudado';
    if (n === 'instalar') { for (const m of e.mods) if (d.ids.includes(m.id)) { m.item = it(m.nova, 'ok', m.item.versao); m.nova = ''; } if (d.painel || e.painel.situacao === 'ausente') { e.painel = it('0.4.0', 'ok', e.painel.versao); e.painel_novo = ''; } }
    if (n === 'remover') { const m = e.mods.find((x) => x.id === d.id); m.nova = m.item.versao; m.item = it('', 'ausente'); }
  } } };
  const h = await (await fetch('../src/index.html')).text(), b = new DOMParser().parseFromString(h, 'text/html').body;
  for (const i of b.querySelectorAll('img')) i.src = '../src/' + i.getAttribute('src');
  for (const n of [...b.children]) if (n.tagName !== 'SCRIPT') document.body.append(n);
  for (const s of ['idioma.js', ...['en', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'ru', 'zh'].map((l) => 'textos/' + l + '.js'), 'textos-app.js', 'bandeiras.js', 'icones.js', 'parceiros.js', 'demo.js', 'cenas.js', 'cenas-app.js', 'instala.js', 'app.js']) await new Promise((f) => { const x = document.createElement('script'); x.src = '../src/' + s; x.onload = f; document.body.append(x); });
})();

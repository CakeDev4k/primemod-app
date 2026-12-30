// A tela de verdade com um app de mentira. ?caso=nova|em-dia|aberto|dev|erro (sem nada: há atualizações)
(async () => {
  const caso = new URLSearchParams(location.search).get('caso') || '', espera = (ms) => new Promise((f) => setTimeout(f, ms)), ouve = {};
  const M = [['premiere-pro-theme', 'Tema', 'Cores prontas ou o seu próprio tema', 'aparencia', 'paleta', '1.3.0'], ['premiere-curvas', 'Curvas', 'Gráfico dentro do Effect Controls', 'edicao', 'curva', '0.1.1'], ['premiere-arrastar-faixas', 'Arrastar nas faixas', 'Liga e desliga vários botões da timeline de uma vez, clicando e arrastando', 'edicao', 'faixas', '0.1.0'], ['premiere-duplicar-sequencia', 'Duplicar sequência e nest', 'No menu do painel da timeline, e no botão direito de um nest', 'edicao', 'duplicar', '0.1.0'], ['premiere-memoria-leve', 'Memória leve', 'Menos RAM parada e menos engasgos', 'desempenho', 'memoria', '0.1.0'], ['premiere-aninhar', 'Aninhar como no After', 'A janela do Pré-compor: deixar os atributos no clipe ou mover tudo para dentro', 'edicao', 'aninhar', '0.1.1'], ['premiere-timeline-leve', 'Timeline leve', 'Pula redesenhos repetidos da timeline', 'desempenho', 'raio', '0.3.0'], ['premiere-puppet', 'Puppet', 'Um botão nas Ferramentas: clique em pontos da imagem no monitor e puxe, como o Puppet do After', 'edicao', 'elo', '0.1.0', 'PuppetPrime']];
  const it = (versao, situacao, anterior = '') => ({ versao, situacao, anterior }), nova = caso === 'nova', dia = caso === 'em-dia' || caso === 'dev';
  const e = { premiere: '27.0.1', aberto: caso === 'aberto', recado: caso === 'erro' ? 'Não consegui baixar. Confira a internet e tente de novo' : '', app: caso ? '' : '0.2.0',
    painel: nova ? it('', 'ausente') : caso === 'dev' ? it('0.3.0', 'desenvolvimento') : it('0.3.0', 'ok', '0.2.0'), painel_novo: nova ? '0.4.0' : dia ? '' : '0.4.0',
    mods: M.map(([id, nome, resumo, grupo, icone, v, efeito = ''], i) => ({ efeito, id, nome, resumo, autor: 'a', grupo, icone, premiere: i === 6 ? 'nao' : i === 2 ? 'testar' : '', item: nova || i === 2 ? it('', 'ausente') : it(i === 0 && !dia ? '1.2.0' : v, i === 1 && !dia ? 'estragado' : 'ok', i === 0 ? '1.1.0' : ''), nova: nova || i === 2 || (!dia && i < 2) ? v : '' })) };
  window.chamou = [];
  window.__TAURI__ = { event: { listen: (n, f) => { ouve[n] = f; } }, core: { invoke: async (n, d) => {
    if (n === 'estado') return JSON.parse(JSON.stringify(e));
    if (n === 'gravador') return nova ? 'sem-cc' : 'nao';
    window.chamou.push([n, d]);
    for (let i = 0; i <= 10; i++) { ouve.andamento({ payload: [i, 10] }); await espera(60); }
    if (caso === 'erro') throw 'mod.dll chegou diferente do que a lista diz. Nada foi mudado';
    if (n === 'instalar') { for (const m of e.mods) if (d.ids.includes(m.id)) { m.item = it(m.nova, 'ok', m.item.versao); m.nova = ''; } if (d.painel || e.painel.situacao === 'ausente') { e.painel = it('0.4.0', 'ok', e.painel.versao); e.painel_novo = ''; } }
    if (n === 'remover') { const m = e.mods.find((x) => x.id === d.id); m.nova = m.item.versao; m.item = it('', 'ausente'); }
  } } };
  const h = await (await fetch('../src/index.html')).text(), b = new DOMParser().parseFromString(h, 'text/html').body;
  for (const n of [...b.children]) if (n.tagName !== 'SCRIPT') document.body.append(n);
  for (const s of ['icones.js', 'demo.js', 'cenas.js', 'cenas-app.js', 'instala.js', 'app.js']) await new Promise((f) => { const x = document.createElement('script'); x.src = '../src/' + s; x.onload = f; document.body.append(x); });
})();

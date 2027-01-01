// Publica o que o assinar.ps1 deixou em saida/. Os arquivos da atualização vão para as versões de primemod-app, de onde o app os busca; a página
// de download, em primemod, leva só os instaladores. Quem já tem o PrimeMod recebe em até
// um dia, quando fechar o Premiere. No dia a dia quem chama é o lancar.mjs, com a confirmação do PIN. Direto daqui, pergunta antes de enviar.
//   node publicar.mjs [--mac <PrimeMod_x_universal.dmg>] [--notas <arquivo .md>] [--so-ver]
// --so-ver confere tudo e diz o que mudaria, sem enviar nada.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { juntar } from '../modspremiere/juntar.mjs';
import { confirmar, gh, REPO } from '../modspremiere/avisos.mjs';
export const PAGINA = 'CakeDev4k/primemod';
const aqui = path.dirname(fileURLToPath(import.meta.url)), { conferir } = createRequire(import.meta.url)('../modspremiere/js/instalados.js');

/// O que muda para quem já tem. mexidos: pastas de mods com código novo desde a última; sem versão nova, ninguém receberia o conserto.
export function comparar(nova, velha, mexidos = []) {
  const de = Object.fromEntries(((velha || {}).mods || []).map((m) => [m.id, m.versao])), linhas = [], erros = [];
  for (const m of nova.mods) if (de[m.id] !== m.versao) linhas.push(`${m.nome}: ${de[m.id] ? de[m.id] + ' para ' : 'novo, '}${m.versao}`);
  if (velha && velha.painel.versao !== nova.painel.versao) linhas.push(`Painel: ${velha.painel.versao} para ${nova.painel.versao}`);
  if (nova.app && ((velha || {}).app || {}).versao !== nova.app.versao) linhas.push(`App: ${velha && velha.app ? velha.app.versao + ' para ' : ''}${nova.app.versao}`);
  for (const id of Object.keys(de)) if (!nova.mods.some((m) => m.id === id)) linhas.push(`${id}: saiu`);
  for (const m of nova.mods) if (de[m.id] === m.versao && mexidos.includes('mods/' + m.id)) erros.push(`${m.id} mudou e continua na ${m.versao}: suba a versão no mod.json`);
  // O painel leva o motor: mudou um dos dois, a versão do painel precisa subir.
  if (velha && velha.painel.versao === nova.painel.versao && mexidos.includes('painel')) erros.push(`O painel ou o motor mudou e continua na ${nova.painel.versao}: suba a versão no CSXS/manifest.xml`);
  if (velha && !(nova.numero > velha.numero)) erros.push('Esta lista é mais antiga que a publicada: assine de novo');
  if (velha && !linhas.length) erros.push('Nenhuma versão mudou: ninguém receberia nada');
  return { linhas, erros };
}
// Os arquivos que mudaram no projeto, em "mods/<id>" e "painel". Teste, documento e ferramenta não chegam a ninguém.
export const mexeu = (arquivos) => [...new Set(arquivos.map((f) => { const m = /^(mods\/[^/_][^/]*)\/(?!.*(\.test\.mjs|teste\.(ps1|cpp)|\/?mudou\.json)$)/.exec(f); return m ? m[1] : /^(js|jsx|styles|CSXS|mac|nativo\/(src|compat))\/|^[^/]+\.html$/.test(f) ? 'painel' : ''; }).filter(Boolean))];

export function conferida(pasta, chave, tipo) {
  const t = fs.readFileSync(path.join(pasta, 'lista.json'));
  if (!conferir(crypto, chave, t, fs.readFileSync(path.join(pasta, 'lista.assinatura')))) throw new Error(`${path.basename(pasta)}: a lista não tem a assinatura certa. Rode o assinar.ps1`);
  const l = JSON.parse(t); if (l.tipo !== tipo) throw new Error(`${path.basename(pasta)}: esta lista é de outro sistema`);
  return l;
}
// A primeira "v0.2.0"; a seguinte com o mesmo app, "v0.2.0-2": mod também se atualiza sem versão nova do app.
export function etiqueta(versao, usadas) { let n = 1, e; do e = `v${versao}${n++ > 1 ? '-' + (n - 1) : ''}`; while (usadas.includes(e)); return e; }

export async function publicar({ saida, dmg, notas, soVer, chave, commit, chama = gh, pergunta = confirmar, diz = console.log }) {
  const nova = conferida(path.join(saida, 'pacote'), chave, 'primemod-lista');
  if (!nova.app) throw new Error('Falta o instalador no pacote. Rode o assinar.ps1');
  const doMac = fs.existsSync(path.join(saida, 'pacote-mac')) && path.join(saida, 'pacote-mac');
  if (doMac) conferida(doMac, chave, 'primemod-lista-mac');
  if (!!dmg !== !!doMac) throw new Error(dmg ? 'Há o .dmg e falta saida/pacote-mac' : 'Há um pacote do Mac: diga onde está o instalador dele, --mac <arquivo.dmg>');
  if (dmg && !/^PrimeMod_\d+\.\d+\.\d+_universal\.dmg$/.test(path.basename(dmg))) throw new Error('O instalador do Mac precisa se chamar PrimeMod_<versão>_universal.dmg: é por esse nome que o site o acha');
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'primemod-publica-'));
  try {
    const todas = JSON.parse(chama('release', 'list', '--repo', REPO, '--limit', '200', '--json', 'tagName,isLatest,isDraft')), atual = todas.find((r) => r.isLatest);
    // O código precisa estar no ar antes: a licença pede, e é dele que se vê o que mudou.
    try { chama('api', `repos/${PAGINA}/commits/${commit}`, '--jq', '.sha'); } catch (e) { throw new Error(`O código desta versão (${commit.slice(0, 7)}) ainda não está no GitHub. Envie antes`); }
    let velha = null, arquivos = [];
    if (atual) {
      chama('release', 'download', atual.tagName, '--repo', REPO, '--pattern', 'lista.json', '--dir', path.join(t, 'velha'));
      velha = JSON.parse(fs.readFileSync(path.join(t, 'velha', 'lista.json'), 'utf8'));
      arquivos = chama('api', `repos/${PAGINA}/compare/${atual.tagName}...${commit}`, '--jq', '.files[].filename').split(/\r?\n/).filter(Boolean);
    }
    const { linhas, erros } = comparar(nova, velha, mexeu(arquivos));
    diz(atual ? `Hoje está no ar a ${atual.tagName}. O que muda:` : 'Ainda não há nenhuma versão no ar. Esta é a primeira:'); for (const l of linhas) diz('  ' + l);
    if (erros.length) throw new Error(erros.join('\n'));
    if (!doMac) diz('Sem o Mac: lá ninguém recebe esta versão, e o botão do site para Mac abre a página de versões.');
    fs.mkdirSync(path.join(t, 'vai'));
    juntar(path.join(t, 'vai'), path.join(saida, 'pacote')); if (doMac) { juntar(path.join(t, 'vai'), doMac, 'mac-'); fs.copyFileSync(dmg, path.join(t, 'vai', path.basename(dmg))); }
    const vai = fs.readdirSync(path.join(t, 'vai')).map((f) => path.join(t, 'vai', f)), nome = etiqueta(nova.app.versao, todas.map((r) => r.tagName));
    diz(`${vai.length} arquivos, ${(vai.reduce((s, f) => s + fs.statSync(f).size, 0) / 1048576).toFixed(1)} MB, na ${nome}.`);
    if (soVer) { diz('Só conferi. Nada foi enviado.'); return ''; }
    if (!await pergunta('\nIsto chega a todo mundo que tem o PrimeMod. Não tem como desfazer em quem já recebeu.', nome)) { diz('Nada foi enviado.'); return ''; }
    const texto = path.join(t, 'notas.md'); fs.writeFileSync(texto, notas ? fs.readFileSync(notas) : linhas.map((l) => '- ' + l).join('\n') + '\n');
    const daqui = path.join(t, 'leia.md'); fs.writeFileSync(daqui, `Arquivos que o PrimeMod baixa sozinho para se atualizar. Para instalar, use a [página do PrimeMod](https://github.com/${PAGINA}/releases/latest).\n`);
    // Primeiro escondidas, com tudo dentro; só então viram as mais novas. Ninguém pega uma versão pela metade.
    chama('release', 'create', nome, '--repo', PAGINA, '--draft', '--target', commit, '--title', 'PrimeMod ' + nome.slice(1), '--notes-file', texto);
    chama('release', 'create', nome, '--repo', REPO, '--draft', '--title', 'Arquivos da atualização ' + nome.slice(1), '--notes-file', daqui);
    try {
      chama('release', 'upload', nome, ...vai.filter((f) => /^PrimeMod_.*\.(exe|dmg)$/.test(path.basename(f))), '--repo', PAGINA);
      chama('release', 'upload', nome, ...vai, '--repo', REPO);
    } catch (e) { throw new Error(`O envio parou no meio. A ${nome} ficou escondida e ninguém a recebe: apague-a em ${PAGINA} e em ${REPO} e rode de novo.\n${e.stderr || e.message}`); }
    // A página antes: quem recebe a atualização já encontra o instalador dela lá.
    for (const r of [PAGINA, REPO]) chama('release', 'edit', nome, '--repo', r, '--draft=false', '--latest');
    diz(`No ar: https://github.com/${PAGINA}/releases/tag/${nome}`);
    return nome;
  } finally { fs.rmSync(t, { recursive: true, force: true }); }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), tira = (n, valor = true) => { const i = args.indexOf(n); return i < 0 ? '' : args.splice(i, valor ? 2 : 1)[valor ? 1 : 0] || ''; };
    const o = { dmg: tira('--mac'), notas: tira('--notas'), soVer: !!tira('--so-ver', false) }, saida = path.join(aqui, 'saida');
    if (args.length) throw new Error('Uso: node publicar.mjs [--mac <arquivo.dmg>] [--notas <arquivo.md>] [--so-ver]');
    await publicar({ ...o, saida, chave: fs.readFileSync(path.join(aqui, 'chave-publica.txt'), 'utf8').trim(), commit: execFileSync('git', ['-C', path.join(saida, 'mods'), 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() });
  } catch (e) { console.error(e.message); process.exit(1); }
}

// Lança tudo o que está registrado (git) e ainda não saiu: monta só o que mudou, testa, assina, envia e confere pelo site.
// Uma confirmação só: o PIN ou a digital do Windows, na hora de assinar. Cancelou ali, nada saiu deste PC.
//   node lancar.mjs            lança
//   node lancar.mjs --so-ver   só diz o que sairia e o que falta
//   node lancar.mjs --ensaio   monta e testa tudo, e para antes do PIN
// Antes: suba a versão do que mudou e escreva mods/<id>/mudou.json. O Mac vai como está no ar: o pacote dele se refaz pelo LEIA.md.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { comparar, conferida, mexeu, PAGINA, publicar } from './publicar.mjs';
import { gh, REPO } from '../modspremiere/avisos.mjs';
import { ler, lerMudou } from '../modspremiere/catalogo.mjs';
const aqui = path.dirname(fileURLToPath(import.meta.url)), SITE = 'https://www.threshold-editor.com/primemod/versoes/';
const git = (pasta, ...a) => execFileSync('git', ['-C', pasta, ...a], { encoding: 'utf8', maxBuffer: 64e6 }).trim();
const linhasDe = (t) => t.split(/\r?\n/).filter(Boolean);

/// O que precisa ser montado de novo, pelos arquivos que mudaram desde o que está no ar.
export function oQueMontar(arquivos) {
  const m = mexeu(arquivos), nativo = arquivos.some((f) => /^nativo\//.test(f) && !/\/testes?\//.test(f));
  return { mods: m.filter((x) => x !== 'painel').map((x) => x.slice(5)), painel: m.includes('painel'), nativo, efeitos: [...new Set(arquivos.map((f) => (/^efeitos\/([^/]+)\//.exec(f) || [])[1]).filter(Boolean))] };
}
/// Mod que sai com versão nova precisa dizer o que mudou: é o que a pessoa lê no app e no Premiere.
export const semTexto = (mods, velha) => mods.filter((m) => !m.mudou && (velha.mods.find((v) => v.id === m.id) || { versao: m.versao }).versao !== m.versao).map((m) => `${m.id}: escreva o que mudou na ${m.versao} em mods/${m.id}/mudou.json`);
/// As notas da página de download, a partir dos mesmos textos.
export function notas(mods, velha, fixas) {
  const t = mods.filter((m) => (velha.mods.find((v) => v.id === m.id) || {}).versao !== m.versao).map((m) => `**${m.nome} ${m.versao}**${velha.mods.some((v) => v.id === m.id) ? '' : ' (novo)'}\n` + (m.mudou ? m.mudou.textos.pt : [m.resumo]).map((x) => '- ' + x).join('\n'));
  return (t.length ? '## O que mudou\n\n' + t.join('\n\n') + '\n\n' : '') + fixas;
}
// fs.cpSync derruba o Node com acento no caminho.
function copiar(de, para) { fs.mkdirSync(para, { recursive: true }); for (const f of fs.readdirSync(de, { withFileTypes: true })) { const a = path.join(de, f.name), b = path.join(para, f.name); if (f.isDirectory()) copiar(a, b); else fs.copyFileSync(a, b); } }
function roda(nome, programa, args, o = {}) {
  return new Promise((ok, ruim) => execFile(programa, args, { maxBuffer: 64e6, windowsHide: true, ...o }, (e, s, r) => { if (!e) return ok(s);
    const l = (s + '\n' + r).trim().split(/\r?\n/).filter((x) => !/^\s*$|^\s*ok |^\s*# Subtest/.test(x)), i = l.findIndex((x) => /^\s*not ok/.test(x));
    ruim(new Error(`${nome} falhou:\n${(i < 0 ? l.slice(-25) : l.slice(i, i + 25)).join('\n')}`));
  }));
}
// Espera todos, e só então conta o que falhou: parar no primeiro deixaria os outros rodando soltos.
async function todos(ps) { const r = await Promise.allSettled(ps), e = r.filter((x) => x.status === 'rejected'); if (e.length) throw new Error(e.map((x) => x.reason.message).join('\n\n')); }

// Nada com o caminho desta máquina, nem com DLL que um PC limpo não tem.
async function limpos(feitos) {
  const eu = ('Users\\' + process.env.USERNAME).toLowerCase();
  for (const f of feitos) { const b = fs.readFileSync(f); for (const c of ['latin1', 'utf16le']) if (b.toString(c).toLowerCase().includes(eu)) throw new Error(`${f} leva o caminho desta máquina`); }
  await roda('depende.mjs', process.execPath, [path.join(aqui, 'depende.mjs'), ...feitos]);
}
// Quatro arquivos por vez. Alguns medem tempo e falham com o PC ocupado: o que falhou roda de novo sozinho, e só aí vale.
export async function testes(arquivos, diz, um = (f) => roda(path.basename(f), process.execPath, ['--test', f])) {
  const fila = [...arquivos], ruins = [];
  await Promise.all([1, 2, 3, 4].map(async () => { while (fila.length) { const f = fila.shift(); try { await um(f); } catch (e) { ruins.push(f); } } }));
  for (const f of ruins) { await um(f); diz(`  ${path.basename(f)} falhou com o PC ocupado e passou sozinho`); }
}

export async function lancar({ soVer, ensaio, projeto = path.join(aqui, '..', 'modspremiere'), diz = console.log } = {}) {
  const comeco = Date.now(), base = path.join(aqui, 'guardados', 'no-ar'), chave = fs.readFileSync(path.join(aqui, 'chave-publica.txt'), 'utf8').trim();
  if (!fs.existsSync(path.join(base, 'lancado.json'))) throw new Error('Falta guardados/no-ar, com o que foi lançado por último. Veja "Lançar" no LEIA.md');
  const ultimo = JSON.parse(fs.readFileSync(path.join(base, 'lancado.json'), 'utf8')), velha = conferida(path.join(base, 'pacote'), chave, 'primemod-lista');
  const noAr = JSON.parse(gh('release', 'list', '--repo', REPO, '--limit', '200', '--json', 'tagName,isLatest')).find((r) => r.isLatest);
  if (!noAr || noAr.tagName !== ultimo.etiqueta) throw new Error(`No ar está a ${noAr && noAr.tagName}, e guardados/no-ar é a ${ultimo.etiqueta}: alguém publicou por outro caminho`);

  // ---- o que sai
  const commit = git(projeto, 'rev-parse', 'HEAD'), doApp = git(aqui, 'rev-parse', 'HEAD'), M = oQueMontar(linhasDe(git(projeto, 'diff', '--name-only', ultimo.mods, commit)));
  const appMexeu = linhasDe(git(aqui, 'diff', '--name-only', ultimo.app, doApp)).some((f) => /^(src|src-tauri)\//.test(f) && !/_testes\.rs$/.test(f));
  const vApp = JSON.parse(git(aqui, 'show', 'HEAD:src-tauri/tauri.conf.json')).version, vai = path.join(aqui, 'guardados', 'vai-' + process.pid);
  let guardar = false;
  try {
    fs.mkdirSync(vai, { recursive: true });
    const mods = path.join(vai, 'mods'), app = path.join(vai, 'primemod-app');
    // O fim de linha igual ao do projeto dos mods: um teste compara os textos dos dois.
    // Sempre do que está registrado: o que outra conversa ainda está escrevendo fica de fora.
    git(vai, 'clone', '-q', '--local', '--no-hardlinks', projeto, mods); git(mods, 'checkout', '-q', commit); git(vai, 'clone', '-q', '--local', '--no-hardlinks', '-c', 'core.autocrlf=false', aqui, app); git(app, 'checkout', '-q', doApp);
    fs.symlinkSync(mods, path.join(vai, 'modspremiere'), 'junction'); // os testes do app procuram o projeto por este nome
    const lista = ler(path.join(mods, 'mods')).map((m) => ({ ...m, mudou: lerMudou(m, path.join(mods, 'mods')) }));
    const nova = { numero: Infinity, mods: lista, painel: { versao: /ExtensionBundleVersion="([^"]+)"/.exec(fs.readFileSync(path.join(mods, 'CSXS', 'manifest.xml'), 'utf8'))[1] }, app: { versao: vApp } };
    const { linhas, erros } = comparar(nova, velha, [...M.mods.map((x) => 'mods/' + x), ...(M.painel ? ['painel'] : [])]);
    if (appMexeu && vApp === velha.app.versao) erros.push(`O app mudou e continua na ${vApp}: suba a versão em src-tauri/tauri.conf.json e Cargo.toml`);
    erros.push(...semTexto(lista, velha));
    diz(`No ar: ${ultimo.etiqueta}. Sai agora:`); for (const l of linhas) diz('  ' + l);
    const solto = [...new Set(linhasDe(git(projeto, 'status', '--porcelain')).map((l) => (/mods\/([^/_][^/]*)\//.exec(l) || [])[1]).filter(Boolean))];
    if (solto.length) diz(`Fica de fora, por ainda não estar registrado: ${solto.join(', ')}`);
    if (erros.length) throw new Error(erros.join('\n'));
    if (soVer) { diz('Só conferi. Nada foi montado.'); return ''; }

    // ---- montar
    copiar(path.join(base, 'bin'), path.join(mods, 'bin')); copiar(path.join(base, 'pacote-mac'), path.join(vai, 'pacote-mac'));
    const dmg = fs.readdirSync(base).find((f) => f.endsWith('.dmg')); fs.copyFileSync(path.join(base, dmg), path.join(vai, dmg)); fs.copyFileSync(path.join(base, 'primemod.exe'), path.join(vai, 'primemod.exe'));
    const ps = (nome, f, ...a) => roda(nome, 'pwsh', ['-NoProfile', '-File', f, ...a]), tauri = path.join(aqui, '..', '..', 'gerenciador', 'app', 'node_modules', '@tauri-apps', 'cli', 'tauri.js'), feitos = [];
    diz('Montando…');
    if (M.nativo) { await ps('build.ps1', path.join(mods, 'build.ps1')); fs.rmSync(path.join(mods, 'nativo', 'target'), { recursive: true, force: true }); }
    else for (const id of M.mods) await ps('build.ps1 ' + id, path.join(mods, 'build.ps1'), '-So', id);
    for (const e of M.efeitos) if (fs.existsSync(path.join(mods, 'efeitos', e, 'montar.ps1'))) await ps('efeito ' + e, path.join(mods, 'efeitos', e, 'montar.ps1'), '-Alvo', 'aex');
    const binarios = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /\.(dll|exe|aex)$/.test(f)).map((f) => path.join(d, f)) : []);
    feitos.push(...['', 'mods', 'efeito'].flatMap((d) => binarios(path.join(mods, 'bin', d))));
    await limpos(feitos);

    // ---- testar: tudo junto, menos o motor, que usa uma chave fixa do registro e só vale a pena quando ele muda
    diz(appMexeu ? 'Testando, e compilando o app ao mesmo tempo…' : 'Testando…');
    const compila = (async () => {
      if (!appMexeu) return;
      // O alvo de sempre, para não compilar tudo de novo. As opções são as do preparar.ps1: sem caminho desta máquina e com o Visual C++ embutido.
      const alvo = path.join(aqui, 'src-tauri', 'target'), sep = String.fromCharCode(31);
      await roda('tauri build', process.execPath, [tauri, 'build', '--no-bundle', '--', '--offline'], { cwd: app, env: { ...process.env, CARGO_TARGET_DIR: alvo, CARGO_ENCODED_RUSTFLAGS: [`--remap-path-prefix=${process.env.USERPROFILE}=.`, '-Ctarget-feature=+crt-static', '-Clink-arg=/PDBALTPATH:%_PDB%'].join(sep) } });
      fs.copyFileSync(path.join(alvo, 'release', 'primemod.exe'), path.join(vai, 'primemod.exe')); await limpos([path.join(vai, 'primemod.exe')]);
    })();
    const gerais = fs.readdirSync(path.join(mods, 'testes')).filter((f) => f.endsWith('.test.mjs') && (M.nativo || f !== 'motor.test.mjs')).map((f) => path.join(mods, 'testes', f));
    await todos([compila, testes(gerais, diz),
      roda('Os testes do app', process.execPath, ['--test', path.join(app, 'testes', 'demo.test.mjs'), path.join(app, 'testes', 'publicar.test.mjs'), path.join(app, 'testes', 'lancar.test.mjs')]),
      roda('A governança', process.execPath, [path.join(aqui, '..', '..', 'governanca', 'verificar.mjs')]), (async () => { for (const id of M.mods) await ps('Os testes de ' + id, path.join(mods, 'testar.ps1'), '-So', id); })()]);

    if (ensaio) { diz(`Ensaio pronto em ${Math.round((Date.now() - comeco) / 1000)} s. Nada foi assinado nem enviado.`); return ''; }

    // ---- a confirmação: o PIN
    diz('Tudo certo. O Windows vai pedir o seu PIN ou a digital: confirmar publica a lista acima.');
    const a = spawnSync('pwsh', ['-NoProfile', '-File', path.join(app, 'assinar.ps1'), '-Saida', vai, '-Assinador', path.join(aqui, '..', '_shared', 'bin', 'ZXPSignCmd.exe'), '-Tauri', tauri], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', windowsHide: true });
    if (a.status !== 0) throw new Error('Nada foi publicado. ' + (a.stdout + a.stderr).trim().split(/\r?\n/).slice(-4).join('\n'));

    // ---- enviar. O código vai antes: a licença pede, e o publicador confere.
    for (const [pasta, c] of [[projeto, commit], [aqui, doApp]]) {
      const ramo = JSON.parse(gh('repo', 'view', pasta === aqui ? REPO : PAGINA, '--json', 'defaultBranchRef')).defaultBranchRef.name;
      git(pasta, 'push', '-q', 'origin', `${c}:refs/heads/${ramo}`);
    }
    const texto = path.join(vai, 'notas.md'); fs.writeFileSync(texto, notas(lista, velha, fs.readFileSync(path.join(app, 'notas-fixas.md'), 'utf8')));
    const nome = await publicar({ saida: vai, dmg: path.join(vai, dmg), notas: texto, chave, commit, pergunta: async () => true, diz });
    guardar = true;

    // ---- o que está no ar passa a ser este; o de antes fica guardado, para uma volta
    const antes = path.join(aqui, 'guardados', 'no-ar-antes'), monta = path.join(vai, 'no-ar');
    fs.mkdirSync(monta); fs.renameSync(path.join(mods, 'bin'), path.join(monta, 'bin')); for (const f of ['pacote', 'pacote-mac', dmg, 'primemod.exe']) fs.renameSync(path.join(vai, f), path.join(monta, f));
    fs.writeFileSync(path.join(monta, 'lancado.json'), JSON.stringify({ etiqueta: nome, mods: commit, app: doApp }, null, 1) + '\n');
    fs.rmSync(antes, { recursive: true, force: true }); fs.renameSync(base, antes); fs.renameSync(monta, base); guardar = false;

    // ---- pelo mesmo caminho de quem usa
    const certa = fs.readFileSync(path.join(base, 'pacote', 'lista.json')); let chegou = false;
    for (let i = 0; i < 12 && !chegou; i++) { try { const r = await fetch(SITE + 'lista.json', { cache: 'no-store' }); chegou = r.ok && Buffer.from(await r.arrayBuffer()).equals(certa); } catch (e) { /* tenta de novo */ } if (!chegou) await new Promise((f) => setTimeout(f, 5000)); }
    diz(chegou ? 'Conferido: o site já entrega esta versão.' : 'O site ainda não entrega esta versão. Confira em um minuto: ' + SITE + 'lista.json');
    diz(`Pronto em ${Math.round((Date.now() - comeco) / 1000)} s. O botão de baixar do site leva até 10 minutos para trocar.`);
    return nome;
  } finally { if (!guardar) fs.rmSync(vai, { recursive: true, force: true }); else diz('Publicado, mas guardados/no-ar não foi trocado: os arquivos estão em ' + vai); }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  try { if (args.some((a) => !['--so-ver', '--ensaio'].includes(a))) throw new Error('Uso: node lancar.mjs [--so-ver | --ensaio]'); await lancar({ soVer: args.includes('--so-ver'), ensaio: args.includes('--ensaio') }); } catch (e) { console.error('\n' + e.message); process.exit(1); }
}

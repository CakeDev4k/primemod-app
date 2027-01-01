// Pacotes de verdade, assinados com uma chave que nasce e morre aqui. Não serve para distribuir: serve para testar.
//   node ensaio.mjs <pasta nova> [modspremiere] [--zxp <ZXPSignCmd.exe>] [--mac <pasta do montar-mac.ps1>] [--so-mac] [--app <instalador>]
// Sai em <pasta nova>: chave.txt, pacote\, versoes\ (o mesmo pacote como fica na página de versões) e, com --mac, pacote-mac\. Com --zxp o painel leva uma assinatura de verdade, com um
// certificado também descartável, e abre no Premiere; sem ele, leva uma de mentira, que só o app aceita.
// --app: faz também pacote-com-app\ (ou pacote-mac-com-app\), que oferece aquele instalador como versão nova do app. O instalador já
//   leva a chave dentro dele, então esta segunda vez precisa da mesma: --chave <arquivo na pasta temporária>, criado na primeira.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const args = process.argv.slice(2), tira = (n, valor = true) => { const i = args.indexOf(n); return i < 0 ? '' : args.splice(i, valor ? 2 : 1)[valor ? 1 : 0]; };
const zxp = tira('--zxp'), mac = tira('--mac'), soMac = tira('--so-mac', false), app = tira('--app'), guardada = tira('--chave');
const aqui = path.dirname(fileURLToPath(import.meta.url)), [saida, projeto = path.join(aqui, '..', 'modspremiere')] = args;
if (!saida || fs.existsSync(saida)) { console.error('Diga uma pasta que ainda não existe'); process.exit(1); }
const { empacotar, empacotarMac, publica } = await import(pathToFileURL(path.join(path.resolve(projeto), 'empacotar.mjs')));
const k = guardada && fs.existsSync(guardada) ? crypto.createPrivateKey(fs.readFileSync(guardada)) : crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey, chave = publica(k), bin = path.join(projeto, 'bin'), tmp = path.join(saida, 'montagem');
const copiar = (de, para) => { fs.mkdirSync(para, { recursive: true }); for (const f of fs.readdirSync(de, { withFileTypes: true })) { const a = path.join(de, f.name), b = path.join(para, f.name); if (f.isDirectory()) copiar(a, b); else fs.copyFileSync(a, b); } };

let certo = false;
try {
  if (guardada && !fs.existsSync(guardada)) fs.writeFileSync(guardada, k.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  // Assina uma cópia da pasta do painel. O certificado e a senha dele somem com a pasta da montagem.
  const senha = crypto.randomBytes(18).toString('hex'), p12 = path.join(tmp, 'teste.p12');
  const rodar = (...a) => { const r = spawnSync(zxp, a, { encoding: 'utf8' }); if (r.status !== 0) throw new Error('ZXPSignCmd: ' + (r.stderr || r.stdout || r.error)); };
  const assinar = (pasta, nome) => {
    if (!zxp) { fs.mkdirSync(path.join(pasta, 'META-INF')); fs.writeFileSync(path.join(pasta, 'META-INF', 'signatures.xml'), 'ensaio'); return pasta; }
    if (!fs.existsSync(p12)) rodar('-selfSignedCert', 'BR', 'SP', 'Teste', 'PrimeMod teste', senha, p12);
    const f = path.join(tmp, nome + '.zxp'), d = path.join(tmp, nome); rodar('-sign', pasta, f, p12, senha);
    fs.mkdirSync(d); const r = spawnSync(path.join(process.env.SystemRoot || '', 'System32', 'tar.exe'), ['-xf', f, '-C', d]); if (r.status !== 0) throw new Error('Não consegui abrir o painel assinado');
    return d;
  };
  fs.mkdirSync(tmp, { recursive: true });

  if (!soMac) {
    copiar(bin, path.join(tmp, 'bin'));
    // Sem os SDKs da Adobe não há como montar os efeitos: entra um arquivo de mentira, e o caminho dele até a pasta da Adobe é o mesmo.
    if (!fs.existsSync(path.join(bin, 'efeito', 'PuppetPrime.marca'))) (await import(pathToFileURL(path.join(path.resolve(projeto), 'testes', 'efeito-falso.mjs')))).porEfeito(path.join(tmp, 'bin'));
    // O motor leva a chave dentro dele: troca a do projeto pela do ensaio.
    const f = path.join(tmp, 'bin', 'motor.dll'), m = fs.readFileSync(f), i = m.indexOf(fs.readFileSync(path.join(projeto, 'chave-publica.txt'), 'utf8').trim());
    if (i < 0) throw new Error('Rode build.ps1 em ' + projeto);
    m.write(chave, i); fs.writeFileSync(f, m); fs.writeFileSync(path.join(tmp, 'bin', 'motor.sha256'), crypto.createHash('sha256').update(m).digest('hex'));
    const o = { bin: path.join(tmp, 'bin'), chave };
    empacotar(path.join(tmp, 'sem'), k, o);
    o.assinado = assinar(path.join(tmp, 'sem', 'painel'), 'assinado');
    empacotar(path.join(saida, 'pacote'), k, o);
    const { juntar } = await import(pathToFileURL(path.join(path.resolve(projeto), 'juntar.mjs')));
    fs.mkdirSync(path.join(saida, 'versoes')); juntar(path.join(saida, 'versoes'), path.join(saida, 'pacote'));
    if (app && app.endsWith('.exe')) empacotar(path.join(saida, 'pacote-com-app'), k, { ...o, app });
  }
  if (mac) {
    const o = { chave, pasta: mac };
    if (zxp) { empacotarMac(path.join(tmp, 'sem-mac'), k, o); o.assinado = assinar(path.join(tmp, 'sem-mac', 'painel'), 'assinado-mac'); }
    empacotarMac(path.join(saida, 'pacote-mac'), k, o);
    if (app && app.endsWith('.dmg')) empacotarMac(path.join(saida, 'pacote-mac-com-app'), k, { ...o, app });
  }
  fs.writeFileSync(path.join(saida, 'chave.txt'), chave);
  certo = true;
} catch (e) { console.error(e.message); } finally { fs.rmSync(certo ? tmp : saida, { recursive: true, force: true }); }
process.exit(certo ? 0 : 1);

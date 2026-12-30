// node ensaio.mjs <pasta nova> [modspremiere]     um pacote de verdade, assinado com uma chave que nasce e morre aqui
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url)), [saida, projeto = path.join(aqui, '..', 'modspremiere')] = process.argv.slice(2);
if (!saida || fs.existsSync(saida)) { console.error('Diga uma pasta que ainda não existe'); process.exit(1); }
const { empacotar, publica } = await import(pathToFileURL(path.join(path.resolve(projeto), 'empacotar.mjs')));
const k = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey, chave = publica(k), bin = path.join(projeto, 'bin'), tmp = path.join(saida, 'montagem');
const copiar = (de, para) => { fs.mkdirSync(para, { recursive: true }); for (const f of fs.readdirSync(de, { withFileTypes: true })) { const a = path.join(de, f.name), b = path.join(para, f.name); if (f.isDirectory()) copiar(a, b); else fs.copyFileSync(a, b); } };
copiar(bin, path.join(tmp, 'bin'));
// O motor leva a chave dentro dele: troca a do projeto pela do ensaio.
const f = path.join(tmp, 'bin', 'motor.dll'), m = fs.readFileSync(f), i = m.indexOf(fs.readFileSync(path.join(projeto, 'chave-publica.txt'), 'utf8').trim());
if (i < 0) { console.error('Rode build.ps1 em ' + projeto); process.exit(1); }
m.write(chave, i); fs.writeFileSync(f, m); fs.writeFileSync(path.join(tmp, 'bin', 'motor.sha256'), crypto.createHash('sha256').update(m).digest('hex'));
const o = { bin: path.join(tmp, 'bin'), chave };
empacotar(path.join(tmp, 'sem'), k, o);
// Assinatura de mentira: o app só vê se ela está lá, quem confere é o Premiere. Este painel não abriria nele.
const assinado = path.join(tmp, 'sem', 'painel'); fs.mkdirSync(path.join(assinado, 'META-INF')); fs.writeFileSync(path.join(assinado, 'META-INF', 'signatures.xml'), 'ensaio');
empacotar(path.join(saida, 'pacote'), k, { ...o, assinado });
fs.writeFileSync(path.join(saida, 'chave.txt'), chave);
fs.rmSync(tmp, { recursive: true });

// Usa o app instalado como uma pessoa usaria, pela porta de teste do WebView2, e confere cada passo no disco.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const [exe, pacote, cep, local, saida] = process.argv.slice(2), S = (ms) => new Promise((f) => setTimeout(f, ms)), painel = path.join(cep, 'com.threshold.modspremiere'), inst = path.join(local, 'instalados');
const porta = 9871; let vivo;
const diz = (ok, t) => console.log((ok ? '  ok    ' : '  RUIM  ') + t), mods = () => (fs.existsSync(inst) ? fs.readdirSync(inst).sort() : []);

async function abrir(args) {
  const t0 = Date.now(), p = spawn(exe, args, { stdio: 'ignore', env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=' + porta } });
  vivo = p;
  let pg; while (!pg && Date.now() - t0 < 60000) { await S(300); try { pg = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((x) => x.type === 'page'); } catch { /* ainda subindo */ } }
  if (!pg) { throw new Error('a janela nao abriu em 60 segundos'); }
  const w = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((f, r) => { w.onopen = f; w.onerror = r; });
  let n = 0; const esp = {}; w.onmessage = (m) => { const j = JSON.parse(m.data); if (esp[j.id]) esp[j.id](j.result); };
  const cdp = (method, params = {}) => new Promise((f) => { esp[++n] = f; w.send(JSON.stringify({ id: n, method, params })); });
  const a = {
    js: async (x) => { const r = await cdp('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; },
    ate: async (x, t, ms = 30000) => { const f = Date.now() + ms; while (Date.now() < f) { if (await a.js('return !!(' + x + ')')) return true; await S(200); } diz(false, 'nao aconteceu: ' + t); return false; },
    foto: async (nome) => fs.writeFileSync(path.join(saida, nome + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64')),
    fecha: async () => { w.close(); p.kill(); for (let i = 0; i < 50; i++) { await S(300); try { await fetch(`http://127.0.0.1:${porta}/json`); } catch { break; } } await S(500); }
  };
  // Na primeira vez ele pergunta o idioma, e a lista so aparece depois da resposta.
  await a.ate(`document.querySelector('#linguas')?.open || document.querySelector('#lista')?.children.length`, 'a tela carregar');
  if (await a.js(`return document.querySelector('#linguas').open`)) {
    await a.foto('0-idioma'); await a.js(`document.querySelector('#linguas [lang=pt]').click()`);
    if (await a.ate(`document.querySelector('#apoio').open`, 'o convite para apoiar')) await a.js(`document.querySelector('#apoio form button').click()`);
  }
  await a.ate(`document.querySelector('#lista')?.children.length`, 'a lista carregar');
  await a.js(`window.B=(t,em=document)=>[...em.querySelectorAll('button')].find(b=>b.textContent===t); window.L=(n)=>{ const b=[...document.querySelectorAll('#lista [data-id]')].find(x=>x.querySelector('span').textContent===n); if(!b) return null; b.click(); return document.querySelector('#cena'); }`);
  return a;
}
const RECADO = `document.querySelector('#recado').textContent`, CARTAO = `document.querySelector('#instala')?.classList.contains('pronto')`;

try {
  let a = await abrir([]);
  await a.ate(`B('Instalar tudo')`, 'aparecer Instalar tudo'); await a.foto('2-antes');
  await a.js(`B('Instalar tudo').click()`); await a.ate(CARTAO, 'terminar de instalar'); await S(900); await a.foto('3-instalado');
  const todos = JSON.parse(fs.readFileSync(path.join(pacote, 'lista.json'), 'utf8')).mods, m = todos[0];
  diz(fs.existsSync(path.join(painel, 'CSXS', 'manifest.xml')) && mods().length === todos.length, `painel e ${mods().length} de ${todos.length} mods instalados`);
  const aex = todos.filter((x) => x.efeito).map((x) => path.join(process.env.ProgramFiles, 'Adobe', 'Common', 'Plug-ins', '7.0', 'MediaCore', 'Threshold', x.efeito, x.efeito + '.aex'));
  diz(aex.length && aex.every((f) => fs.existsSync(f)), `${aex.length} efeito(s) na pasta da Adobe`);
  await a.js(`document.querySelector('#instala button').click()`); await S(900); await a.foto('4-lista');
  diz(await a.js(`return document.querySelectorAll('#lista [data-id]').length>2 && !!document.querySelector('#palco svg').children.length`), 'a lista e a animacao do mod aparecem');

  const dll = path.join(inst, m.id, 'mod.dll'), certo = fs.readFileSync(dll), nome = await a.js(`return (await window.__TAURI__.core.invoke('estado',{buscar:false})).mods.find(x=>x.id===${JSON.stringify(m.id)}).nome`), n = JSON.stringify(nome);
  fs.writeFileSync(dll, Buffer.concat([certo, Buffer.from('x')]));
  await a.js(`document.querySelector('#buscar').click()`);
  if (await a.ate(`L(${n}) && B('Consertar', L(${n}))`, 'perceber o arquivo estragado')) { await a.js(`document.querySelector('#instala').classList.remove('pronto'); B('Consertar', L(${n})).click()`); await a.ate(CARTAO, 'consertar'); }
  diz(fs.readFileSync(dll).equals(certo), 'arquivo estragado foi percebido e consertado');
  await a.ate(`!document.querySelector('#instala').open`, 'o cartao fechar sozinho');

  await a.js(`L(${n}).querySelector('.mais > button').click(); [...document.querySelectorAll('.menu button')].find(b=>b.textContent==='Remover').click()`);
  await a.js(`document.querySelector('#pergunta [value=sim]').click()`); await a.ate(`/removido/.test(${RECADO})`, 'remover um mod');
  diz(!mods().includes(m.id) && mods().length === todos.length - 1, 'remover um mod tira so ele');

  // O que o painel e os mods deixam depois de usados: aqui o Premiere nunca abriu, entao nada disso existiria.
  const usados = ['log.txt', 'conferencia.json', 'relatos.json', 'selos-123.txt', 'temas.json'].map((f) => path.join(local, f));
  fs.mkdirSync(local, { recursive: true }); for (const f of usados) fs.writeFileSync(f, '{}');
  await a.js(`B('Remover o PrimeMod').click(); document.querySelector('#pergunta input').checked=true; document.querySelector('#pergunta [value=sim]').click()`);
  await a.ate(`/PrimeMod removido/.test(${RECADO})`, 'remover tudo'); await a.foto('5-removido');
  diz(!fs.existsSync(painel) && !mods().length, 'remover tudo tira o painel e os mods');
  diz(!aex.some((f) => fs.existsSync(f)), 'e os efeitos');
  diz(!usados.some((f) => fs.existsSync(f)), 'e o que foi anotado durante o uso');
  await a.fecha();
} catch (e) { diz(false, 'parou: ' + e.message); vivo?.kill(); process.exit(1); }
process.exit(0);

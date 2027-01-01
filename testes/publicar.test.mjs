// node --test testes/publicar.test.mjs    (o GitHub é de mentira: nada sai daqui)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { comparar, conferida, etiqueta, mexeu, PAGINA, publicar } from '../publicar.mjs';
import { assinarAvisos, enviarAvisos, REPO } from '../../modspremiere/avisos.mjs';
import { publica } from '../../modspremiere/empacotar.mjs';
const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { privateKey: k } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), chave = publica(k), COMMIT = 'a'.repeat(40);
const lista = (numero, mods, o = {}) => ({ tipo: 'primemod-lista', numero, painel: { versao: '0.2.0' }, mods: Object.entries(mods).map(([id, versao]) => ({ id, nome: id.toUpperCase(), versao })), app: { versao: '0.2.0', arquivo: 'PrimeMod_0.2.0_x64-setup.exe' }, ...o });

function mesa() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'publicar-')), saida = path.join(d, 'saida'), por = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); };
  const pacote = (l, nome = 'pacote') => {
    const p = path.join(saida, nome), t = Buffer.from(JSON.stringify(l)); fs.rmSync(p, { recursive: true, force: true });
    por(path.join(p, 'lista.json'), t); por(path.join(p, 'lista.assinatura'), crypto.sign('sha256', t, { key: k, dsaEncoding: 'ieee-p1363' }));
    por(path.join(p, 'painel', 'js', 'a.js'), 'a'); for (const m of l.mods) por(path.join(p, 'mods', m.id, 'mod.dll'), m.versao); if (l.app) por(path.join(p, l.app.arquivo), 'instalador');
  };
  // Guarda o que o GitHub guardaria.
  const nuvem = { soltas: {}, pagina: {}, mudou: [], tem: true, quebra: '', ordem: [] };
  const chama = (...a) => {
    const o = (n) => a[a.indexOf(n) + 1]; nuvem.ordem.push(a.slice(0, 2).join(' '));
    assert.ok(a[0] === 'api' ? a[1].startsWith(`repos/${PAGINA}/`) : [REPO, PAGINA].includes(o('--repo'))); const aqui = a[0] !== 'api' && o('--repo') === PAGINA ? nuvem.pagina : nuvem.soltas;
    if (nuvem.quebra === a[1]) throw Object.assign(new Error('x'), { stderr: 'caiu a internet' });
    if (a[0] === 'api') { if (a[1].includes('/commits/')) { if (!nuvem.tem) throw new Error('404'); return COMMIT; } return nuvem.mudou.join('\n') + '\n'; }
    const r = aqui[a[2]];
    if (a[1] === 'list') return JSON.stringify(Object.entries(nuvem.soltas).map(([tagName, x]) => ({ tagName, isDraft: x.rascunho, isLatest: x.nova })));
    if (a[1] === 'view') { if (!r) throw Object.assign(new Error('x'), { stderr: 'release not found' }); return ''; }
    if (a[1] === 'create') { assert.ok(!r); aqui[a[2]] = { rascunho: a.includes('--draft'), nova: false, pre: a.includes('--prerelease'), naoNova: a.includes('--latest=false'), arquivos: {}, notas: a.includes('--notes-file') && fs.readFileSync(o('--notes-file'), 'utf8') }; return ''; }
    if (a[1] === 'upload') { for (const f of a.slice(3, a.indexOf('--repo'))) { const n = path.basename(f); assert.ok(!r.arquivos[n] || a.includes('--clobber')); r.arquivos[n] = fs.readFileSync(f); } return ''; }
    if (a[1] === 'download') { fs.mkdirSync(o('--dir'), { recursive: true }); fs.writeFileSync(path.join(o('--dir'), o('--pattern')), r.arquivos[o('--pattern')]); return ''; }
    if (a[1] === 'edit') { for (const x of Object.values(aqui)) x.nova = false; r.rascunho = false; r.nova = true; return ''; }
    throw new Error('não conheço ' + a.join(' '));
  };
  const falas = [], vai = (o = {}) => publicar({ saida, chave, commit: COMMIT, chama, pergunta: async (t, p) => { falas.push(t + p); return o.sim !== false; }, diz: (t) => falas.push(t), ...o });
  return { d, saida, por, pacote, nuvem, chama, falas, vai, fim: () => fs.rmSync(d, { recursive: true, force: true }) };
}

test('a primeira versão, e depois só um mod novo', async () => {
  const m = mesa();
  try {
    m.pacote(lista(1, { a: '1.0.0', b: '1.0.0' }));
    assert.equal(await m.vai({ soVer: true }), ''); assert.equal(await m.vai({ sim: false }), ''); assert.deepEqual(m.nuvem.soltas, {}, 'ver e dizer não deixam tudo como estava');
    assert.equal(await m.vai(), 'v0.2.0');
    assert.deepEqual(Object.keys(m.nuvem.soltas['v0.2.0'].arquivos).sort(), ['PrimeMod_0.2.0_x64-setup.exe', 'a.pacote', 'b.pacote', 'lista.assinatura', 'lista.json', 'painel.pacote']);
    assert.ok(m.nuvem.soltas['v0.2.0'].nova && !m.nuvem.soltas['v0.2.0'].rascunho);
    assert.deepEqual(Object.keys(m.nuvem.pagina['v0.2.0'].arquivos), ['PrimeMod_0.2.0_x64-setup.exe'], 'a página de download só tem o instalador'); assert.ok(m.nuvem.pagina['v0.2.0'].nova);
    m.pacote(lista(2, { a: '1.0.0', b: '1.0.1' })); m.nuvem.mudou = ['mods/b/mod.cpp', 'mods/a/a.test.mjs', 'LEIA.md', 'mods/_modelo/mod.cpp']; m.falas.length = 0;
    assert.equal(await m.vai(), 'v0.2.0-2'); assert.ok(m.falas.includes('  B: 1.0.0 para 1.0.1')); assert.ok(!m.falas.join().includes('A: '));
    assert.equal(m.nuvem.pagina['v0.2.0-2'].notas, '- B: 1.0.0 para 1.0.1\n');
  } finally { m.fim(); }
});

test('o que não pode sair: sem assinatura, velha, sem subir a versão, código fora do ar', async () => {
  const m = mesa();
  try {
    m.pacote(lista(5, { a: '1.0.0' })); await m.vai(); const antes = JSON.stringify(Object.keys(m.nuvem.soltas));
    const nao = async (l, motivo, o) => { if (l) m.pacote(l); await assert.rejects(m.vai(o), motivo); assert.equal(JSON.stringify(Object.keys(m.nuvem.soltas)), antes); };
    await nao(lista(5, { a: '1.0.1' }), /mais antiga/); await nao(lista(6, { a: '1.0.0' }), /Nenhuma versão mudou/);
    m.nuvem.mudou = ['mods/a/mod.cpp', 'js/painel.js', 'nativo/src/lib.rs']; await nao(lista(6, { a: '1.0.0', b: '1.0.0' }), /a mudou e continua na 1\.0\.0[^]*O painel ou o motor mudou/); m.nuvem.mudou = [];
    await nao(lista(6, { a: '1.0.1' }, { app: undefined }), /Falta o instalador/);
    m.nuvem.tem = false; await nao(lista(6, { a: '1.0.1' }), /não está no GitHub/); m.nuvem.tem = true;
    m.por(path.join(m.saida, 'pacote', 'lista.json'), JSON.stringify(lista(7, { a: '9.9.9' }))); await nao(null, /assinatura certa/);
    m.pacote(lista(6, { a: '1.0.1' })); await nao(null, /falta saida\/pacote-mac/, { dmg: 'PrimeMod_0.2.0_universal.dmg' });
    assert.throws(() => conferida(path.join(m.saida, 'pacote'), chave, 'primemod-lista-mac'), /outro sistema/);
  } finally { m.fim(); }
});

test('o Mac vai junto com nome próprio, e o .dmg fica onde o site procura', async () => {
  const m = mesa();
  try {
    m.pacote(lista(1, { a: '1.0.0' })); m.pacote(lista(1, { 'efeito-puppet': '0.1.0' }, { tipo: 'primemod-lista-mac', app: undefined }), 'pacote-mac');
    await assert.rejects(m.vai(), /diga onde está o instalador/);
    const dmg = path.join(m.d, 'PrimeMod_0.2.0_universal.dmg'); fs.writeFileSync(dmg, 'dmg');
    await assert.rejects(m.vai({ dmg: path.join(m.d, 'outro.dmg') }), /precisa se chamar/);
    await m.vai({ dmg }); const a = Object.keys(m.nuvem.soltas['v0.2.0'].arquivos);
    for (const f of ['mac-lista.json', 'mac-lista.assinatura', 'mac-painel.pacote', 'mac-efeito-puppet.pacote', 'PrimeMod_0.2.0_universal.dmg', 'lista.json']) assert.ok(a.includes(f), f);
  } finally { m.fim(); }
});

test('envio que para no meio não chega a ninguém', async () => {
  const m = mesa();
  try {
    m.pacote(lista(1, { a: '1.0.0' })); m.nuvem.quebra = 'upload'; await assert.rejects(m.vai(), /ficou escondida[^]*caiu a internet/);
    assert.ok(m.nuvem.soltas['v0.2.0'].rascunho && !m.nuvem.soltas['v0.2.0'].nova); assert.ok(!m.nuvem.ordem.includes('release edit'));
  } finally { m.fim(); }
});

test('os avisos ficam na etiqueta deles, que nunca é a versão mais nova', async () => {
  const m = mesa();
  try {
    m.pacote(lista(1, { a: '1.0.0' })); await m.vai();
    enviarAvisos(assinarAvisos({ barrados: [] }, k, chave, 1), m.chama); enviarAvisos(assinarAvisos({ barrados: [{ id: 'a', ate: '1.0.0', motivo: { pt: 'x' } }] }, k, chave, 2), m.chama);
    const r = m.nuvem.soltas.avisos; assert.ok(r.pre && r.naoNova && !r.nova && m.nuvem.soltas['v0.2.0'].nova);
    assert.deepEqual(Object.keys(r.arquivos), ['avisos.json', 'avisos.assinatura']); assert.equal(JSON.parse(r.arquivos['avisos.json']).numero, 2);
    m.nuvem.quebra = 'view'; assert.throws(() => enviarAvisos(assinarAvisos({ barrados: [] }, k, chave, 3), m.chama), 'sem internet não é o mesmo que não existir');
  } finally { m.fim(); }
});

test('sem ninguém no terminal, não publica', () => {
  const r = spawnSync(process.execPath, [path.join(raiz, '..', 'modspremiere', 'avisos.mjs'), 'publicar'], { encoding: 'utf8', input: 'publicar\n' });
  assert.equal(r.status, 1); assert.match(r.stderr, /Rode num terminal/);
});

test('etiquetas e pastas', () => {
  assert.equal(etiqueta('0.2.0', []), 'v0.2.0'); assert.equal(etiqueta('0.2.0', ['v0.2.0', 'v0.2.0-2']), 'v0.2.0-3');
  assert.deepEqual(mexeu(['mods/x/mod.cpp', 'mods/x/readme.md', 'mods/y/teste.cpp', 'testes/a.mjs', 'build.ps1', 'mac/painel.js', 'index.html', 'docs/a.html']), ['mods/x', 'painel']);
  assert.deepEqual(comparar(lista(2, { a: '1' }), lista(1, { a: '1', b: '1' })).linhas, ['b: saiu']);
});

// node --test testes/lancar.test.mjs    (só as contas: nada é montado nem enviado)
import test from 'node:test';
import assert from 'node:assert/strict';
import { notas, oQueMontar, semTexto, testes } from '../lancar.mjs';
import { mexeu } from '../publicar.mjs';
const velha = { mods: [{ id: 'a', versao: '0.1.0' }, { id: 'b', versao: '0.1.0' }] };
const mods = [{ id: 'a', nome: 'A', resumo: 'faz a', versao: '0.1.1', mudou: { versao: '0.1.1', textos: { pt: ['um', 'dois'] } } }, { id: 'b', nome: 'B', resumo: 'faz b', versao: '0.1.0' }, { id: 'c', nome: 'C', resumo: 'faz c', versao: '0.1.0' }];

test('só se monta o que mudou', () => {
  assert.deepEqual(oQueMontar(['mods/a/mod.cpp', 'mods/b/b.test.mjs', 'README.md']), { mods: ['a'], painel: false, nativo: false, efeitos: [] });
  assert.deepEqual(oQueMontar(['nativo/src/lib.rs', 'efeitos/puppet/src/x.cpp', 'js/painel.js']), { mods: [], painel: true, nativo: true, efeitos: ['puppet'] });
  assert.deepEqual(mexeu(['mods/a/mudou.json']), [], 'corrigir o texto não pede versão nova');
});
test('versão nova sem dizer o que mudou não sai', () => {
  assert.deepEqual(semTexto(mods, velha), []);
  assert.match(semTexto([{ ...mods[0], mudou: undefined }], velha)[0], /^a: escreva o que mudou na 0\.1\.1 em mods\/a\/mudou\.json$/);
});
test('as notas saem dos mesmos textos, só do que mudou', () => {
  assert.equal(notas(mods, velha, 'FIXO'), '## O que mudou\n\n**A 0.1.1**\n- um\n- dois\n\n**C 0.1.0** (novo)\n- faz c\n\nFIXO'); assert.equal(notas(mods.slice(1, 2), velha, 'FIXO'), 'FIXO');
});
test('teste que falhou roda de novo sozinho; falhou outra vez, não sai', async () => {
  const vezes = {}, falas = [], um = (ruim) => async (f) => { vezes[f] = (vezes[f] || 0) + 1; if (ruim(f)) throw new Error(f + ' quebrou'); };
  await testes(['a', 'b', 'c', 'd', 'e'], (x) => falas.push(x), um((f) => f === 'c' && vezes.c === 1)); assert.deepEqual(vezes, { a: 1, b: 1, c: 2, d: 1, e: 1 }); assert.equal(falas.length, 1);
  await assert.rejects(testes(['a', 'z'], () => {}, um((f) => f === 'z')), /z quebrou/);
});

// As cenas de "O que muda": desenham em qualquer instante, são sempre iguais no mesmo instante e cobrem todos os mods.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const D = createRequire(import.meta.url)('../src/demo.js'), mods = new URL('../../modspremiere/mods/', import.meta.url);
for (const [id, m] of Object.entries(D.MODS)) test(id, () => {
  for (const com of [false, true]) {
    const vistos = new Set();
    for (let t = 0; t <= m.dura[+com] + .05; t += 1 / 30) {
      const q = D.quadro(id, t, com); vistos.add(q);
      assert.doesNotMatch(q, /NaN|undefined|Infinity|null/, `${id} ${com} ${t}`); assert.doesNotMatch(q, /Gradient/);
      assert.equal((q.match(/<g[ >]/g) || []).length, (q.match(/<\/g>/g) || []).length); assert.equal(q, D.quadro(id, t, com));
    }
    assert.ok(vistos.size > 20 || (id === 'premiere-pro-theme' && !com), 'cena parada');
  }
  assert.ok(m.fala && m.sem && m.com && m.passos.length === 3);
});
test('todo mod do projeto tem cena', { skip: !fs.existsSync(mods) }, () => {
  for (const d of fs.readdirSync(mods, { withFileTypes: true })) if (d.isDirectory() && d.name.startsWith('premiere-')) assert.ok(D.MODS[d.name], d.name);
});

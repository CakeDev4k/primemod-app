// As cenas de "O que muda": desenham em qualquer instante, são sempre iguais no mesmo instante e cobrem todos os mods.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const exige = createRequire(import.meta.url), D = exige('../src/demo.js'), mods = new URL('../../modspremiere/mods/', import.meta.url);
exige('../src/cenas.js'); exige('../src/cenas-app.js');
for (const [id, m] of Object.entries(D.MODS)) test(id, () => {
  for (const com of [false, true]) {
    const vistos = new Set();
    for (let t = 0; t <= m.dura[+com] + .05; t += 1 / 30) {
      const q = D.quadro(id, t, com); vistos.add(q);
      assert.doesNotMatch(q.replace(/>(Criar null de controle|Um null)</g, '><'), /NaN|undefined|Infinity|null/, `${id} ${com} ${t}`); assert.doesNotMatch(q, /Gradient/);
      assert.equal((q.match(/<g[ >]/g) || []).length, (q.match(/<\/g>/g) || []).length); assert.equal(q, D.quadro(id, t, com));
    }
    // O antes pode ser uma tela quieta com um aviso; o depois tem de se mexer.
    assert.ok(vistos.size > (com ? 20 : 0), 'cena parada');
  }
  assert.ok(m.fala && m.sem && m.com && m.passos.length === 3);
});
test('toda imagem citada existe na pasta', () => {
  const tem = [...D.IMAGENS.matchAll(/id="(img-[\w-]+)" href="([^"]+)"/g)].map((m) => { assert.ok(fs.existsSync(new URL('../src/' + m[2], import.meta.url)), m[2]); return m[1]; });
  for (const [id, m] of Object.entries(D.MODS)) for (const com of [false, true]) for (let t = 0; t < m.dura[+com]; t += .1) for (const u of D.quadro(id, t, com).matchAll(/href="#(img-[^"]+)"/g)) assert.ok(tem.includes(u[1]), u[1]);
});
test('todo mod do projeto tem cena', { skip: !fs.existsSync(mods) }, () => {
  for (const d of fs.readdirSync(mods, { withFileTypes: true })) if (d.isDirectory() && d.name.startsWith('premiere-')) assert.ok(D.MODS[d.name], d.name);
});
test('cenas.js é o mesmo dos GIFs do projeto dos mods', { skip: !fs.existsSync(mods) }, () => {
  const lf = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(lf(new URL('../src/cenas.js', import.meta.url)), lf(new URL('../docs/gifs/cenas.js', mods)), 'copie docs/gifs/cenas.js para src');
});

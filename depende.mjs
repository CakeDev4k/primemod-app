// Falha se algum programa ou DLL pedir um arquivo que um Windows limpo nao tem, como o VCRUNTIME140.dll.
// Le a lista de importacoes do proprio arquivo; neste PC, com o Visual C++ instalado, rodar nao mostraria nada.
import fs from 'node:fs'; import path from 'node:path';
function importa(f) {
  const b = fs.readFileSync(f), pe = b.readUInt32LE(60), o = pe + 24, dir = o + (b.readUInt16LE(o) === 0x20b ? 112 : 96), s = o + b.readUInt16LE(pe + 20), sai = [];
  const onde = (r) => { for (let i = 0; i < b.readUInt16LE(pe + 6); i++) { const q = s + i * 40, va = b.readUInt32LE(q + 12); if (r >= va && r < va + Math.max(b.readUInt32LE(q + 8), b.readUInt32LE(q + 16))) return r - va + b.readUInt32LE(q + 20); } };
  // 1: importacoes normais; 13: as que so carregam no primeiro uso.
  for (const [k, passo, nome] of [[1, 20, 12], [13, 32, 4]]) { const r = b.readUInt32LE(dir + k * 8); if (r) for (let a = onde(r); b.readUInt32LE(a + nome); a += passo) { const n = onde(b.readUInt32LE(a + nome)); sai.push(b.toString('latin1', n, b.indexOf(0, n))); } }
  return sai;
}
let ruim = 0;
for (const f of process.argv.slice(2)) { const x = importa(f).filter((n) => /^(vcruntime|msvcp|concrt|vcomp|mfc|libstdc|libgcc|libwinpthread|libc\+\+|libunwind)/i.test(n)); if (x.length) { ruim++; console.log(path.basename(f) + ' precisa de ' + x.join(', ') + ', que um Windows limpo nao tem'); } }
process.exit(ruim ? 1 : 0);

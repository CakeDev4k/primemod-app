// O Windows aceita cada programa e DLL do pacote? Copia cada um para o disco e tenta carregar. O codigo de saida e quantos ele recusou.
// Nenhum faz nada fora do Premiere: as DLLs nao tem DllMain e o carregar.exe sai com 2 quando nao acha o Premiere.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const pacote = process.argv[2], d = fs.mkdtempSync(path.join(os.tmpdir(), 'mede-')); // pasta nova a cada vez: o Windows guarda a resposta por arquivo
const lista = [['carregar.exe', 'painel/bin/carregar.exe'], ['motor.dll', 'painel/bin/motor.dll'], ...fs.readdirSync(path.join(pacote, 'mods')).map((m) => [m + '.dll', 'mods/' + m + '/mod.dll'])];
let n = 0;
for (const [nome, de] of lista) {
  const f = path.join(d, nome); fs.writeFileSync(f, fs.readFileSync(path.join(pacote, de)));
  let r, ok;
  if (nome.endsWith('.exe')) { r = spawnSync(f, [], { timeout: 20000 }); ok = !r.error; r = r.error ? r.error.message : 'codigo ' + r.status; }
  else { r = spawnSync(process.execPath, ['-e', 'try{process.dlopen({exports:{}},process.argv[1])}catch(e){process.stdout.write(e.message)}', f], { timeout: 20000, encoding: 'utf8' }); r = r.stdout.split(/\r?\n/)[0] || 'codigo ' + r.status; ok = /self-register/.test(r); }
  if (!ok) n++;
  console.log((ok ? '  entrou    ' : '  recusado  ') + nome + (ok ? '' : '  (' + r + ')'));
}
process.exit(n);

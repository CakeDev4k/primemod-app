// A senha, lida da entrada, abre esta chave? Quem pergunta: senhas.ps1 guardar.
import fs from 'node:fs';
import crypto from 'node:crypto';
const passphrase = fs.readFileSync(0, 'utf8').replace(/^\ufeff/, '').split(/\r?\n/)[0];
try { crypto.createPrivateKey({ key: fs.readFileSync(process.argv[2]), passphrase }); } catch { process.exit(1); }

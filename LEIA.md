# PrimeMod (app)

Instala, atualiza, volta e remove o painel e os mods do projeto `modspremiere`. Windows, Tauri, sem conta e sem coletar nada.

| Arquivo | O que faz |
|---|---|
| `src-tauri/src/nucleo.rs` | Tudo que muda pasta. Sem nada de tela |
| `troca.rs` | Troca uma pasta inteira só renomeando; `recuperar` termina ou desfaz o que uma queda deixou no meio |
| `lista.rs`, `assinatura.rs` | A lista, o lacre de cada mod e a assinatura. Mesmo formato de `modspremiere/empacotar.mjs` |
| `efeito.rs` | O efeito de vídeo que um mod traz (`.aex`): o app se abre elevado só para copiar ou apagar |
| `origem.rs` | Baixa por https, ou lê de uma pasta |
| `premiere.rs` | Premiere aberto, versão instalada e gravador do Parenting |
| `src/` | A tela. Não acessa disco nem rede |

## Regras

- Nada é usado antes de conferir: a lista e cada mod têm assinatura, e cada arquivo tem SHA-256. Baixa e confere tudo antes de trocar a
  primeira pasta.
- Com o Premiere aberto, não muda nada.
- Efeito de vídeo vai para a pasta da Adobe, que pede administrador. Só pergunta quando o efeito muda, e quem copia confere a assinatura
  de novo. Sem a permissão, o mod dele fica como estava e o resto entra.
- Pasta ligada a outra (instalação de desenvolvimento) não é tocada.
- Guarda uma versão anterior de cada coisa. Um conserto não guarda o que estava estragado.
- Lista mais antiga que a última vista não vale.

## Testar

- `testar.ps1` (PowerShell 7): todos os testes, com um pacote de verdade feito por `../modspremiere`. O teste `rede` é à parte.
- `ensaio.ps1`: abre o app numa pasta de mentira, com uma chave de teste. O painel dali não abriria no Premiere. Um arquivo chamado
  `recusar` na pasta do ensaio faz as vezes de quem nega a permissão de administrador.
- Só a tela: sirva esta pasta e abra `testes/previa.html?caso=nova`, `em-dia`, `aberto`, `dev`, `erro` ou sem nada.

## Gerar uma versão

`preparar.ps1` monta o app, os mods e os efeitos (precisa dos SDKs da Adobe) a partir do último commit, em `saida/`. `assinar.ps1` pede as duas senhas e deixa o pacote em
`saida/pacote`. Nenhum dos dois publica. Para instalar de uma pasta: `primemod.exe --de <pasta do pacote>`.

`prova.ps1 ligar | abrir | conferir | devolver` instala o pacote no Premiere deste PC com o modo de depuração desligado, e depois devolve a ligação de
desenvolvimento como estava.

`limpo.ps1` ensaia o pacote num Windows limpo: abre a Área Restrita, que instala, usa e desinstala o app sozinha, e deixa resultado e fotos em
`saida/limpo/resultado`. Lá não há Premiere: os mods funcionando num segundo PC são outro teste.

## O que falta para distribuir

1. A chave e o certificado do painel, com senhas do dono: `senhas.ps1 chave` e `senhas.ps1 certificado`. A parte pública vai sozinha
   para `chave-publica.txt`, aqui e em `modspremiere`; depois, `build.ps1` lá. Com zeros, o app recusa tudo.
2. O endereço das versões em `ORIGEM` (`lib.rs`).
3. O painel como ZXP assinado, e a prova de que ele abre com o modo de depuração desligado.
4. Ensaiar num Windows limpo.

Licença: GPLv3, em `LICENCA`.

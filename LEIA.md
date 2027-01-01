# PrimeMod (app)

Instala, atualiza, volta e remove o painel e os mods do projeto `modspremiere`. Windows e Mac, Tauri, sem conta e sem coletar nada.
O instalador traz tudo dentro: a pasta `pacote`, ao lado do programa, é a primeira origem que ele lê.

| Arquivo | O que faz |
|---|---|
| `src-tauri/src/nucleo.rs` | Tudo que muda pasta. Sem nada de tela |
| `troca.rs` | Troca uma pasta inteira só renomeando; `recuperar` termina ou desfaz o que uma queda deixou no meio |
| `lista.rs`, `assinatura.rs` | A lista, o lacre de cada mod e a assinatura. Mesmo formato de `modspremiere/empacotar.mjs` |
| `efeito.rs` | O efeito de vídeo que um mod traz (`.aex`, ou a pasta `.plugin` no Mac): o app se abre elevado só para copiar ou apagar |
| `ligados.rs` | Liga e desliga um mod: a mesma escolha do painel, no registro |
| `origem.rs` | Lê o pacote de dentro do instalador, baixa por https, ou lê de uma pasta |
| `premiere.rs` | Premiere aberto, versões instaladas e gravador do Parenting |
| `mac.rs` | O que só existe no Mac: a senha de administrador, o modo de extensões e a troca do próprio app |
| `../desinstalar.nsh` | O desinstalador do Windows tira também o painel, os mods e os efeitos, se a pessoa quiser |
| `src/` | A tela. Não acessa disco nem rede |

## Regras

- Nada é usado antes de conferir: a lista e cada mod têm assinatura, e cada arquivo tem SHA-256. Baixa e confere tudo antes de trocar a
  primeira pasta.
- Com o Premiere aberto, não muda arquivo nenhum. Ligar e desligar um mod pode: é só a escolha, e o motor obedece na hora.
- Vários Premieres no mesmo PC dividem o painel e os mods. Um mod entra se serve em pelo menos um deles; a tela diz em quais não serve.
  Num PC só com Premiere antes do 25.6, o gravador do Parenting nem é oferecido: lá o Parenting grava de outro jeito, ou não existe.
- No Mac entram o painel (com o Parenting e as ferramentas que não precisam de DLL), o gravador e os efeitos. A tela diz quais são; os mods que
  mudam o Premiere por dentro só existem no Windows.
- Enquanto o painel não tiver assinatura, o app do Mac liga o `PlayerDebugMode` do CSXS 9 ao 13 e anota como estava, para devolver ao remover.
  No Windows isso não existe, de propósito: painel sem assinatura é recusado.
- Efeito de vídeo vai para a pasta da Adobe, que pede administrador. Só pergunta quando o efeito muda, e quem copia confere a assinatura
  de novo. Sem a permissão, o mod dele fica como estava e o resto entra.
- Pasta ligada a outra (instalação de desenvolvimento) não é tocada.
- Guarda uma versão anterior de cada coisa. Um conserto não guarda o que estava estragado.
- Lista mais antiga que a última vista não vale.
- Na primeira vez, pergunta o idioma. A escolha fica em `HKCU\Software\ThresholdMods\Config`, `Idioma`, e o painel no Premiere usa a mesma. Os textos ficam em
  `src/textos/`, cópia de `../modspremiere/js/textos/`; as bandeiras, em `src/bandeiras.js`.

## Testar

- `testar.ps1` (PowerShell 7): todos os testes, com um pacote de verdade feito por `../modspremiere`. O teste `rede` é à parte.
- `ensaio.ps1`: abre o app numa pasta de mentira, com uma chave de teste. O painel dali não abriria no Premiere. Um arquivo chamado
  `recusar` na pasta do ensaio faz as vezes de quem nega a permissão de administrador.
- Só a tela: sirva esta pasta e abra `testes/previa.html?caso=nova`, `em-dia`, `aberto`, `dev`, `erro` ou sem nada. Com `&idioma=de` já abre no idioma;
  sem ele, pergunta. Servindo a pasta `Extensões` inteira, `?tudo` mostra todos os mods. `medirTextos()`, de `testes/medir-textos.js`, aponta texto que
  estoura nas animações.

- Sem janela: `primemod --sem-janela estado | instalar | atualizar | remover | tem | gravador | tirar-gravador | app`. Responde uma linha em JSON.
- O instalador inteiro: `montar-teste.ps1 -Saida <pasta>` faz um que instala em qualquer PC, sem internet, com chave e certificado que somem no fim.
  `testes/maquina/` usa os dois instaladores de verdade, em máquinas do GitHub Actions que somem depois: `windows.ps1`, `mac.sh` e
  `instaladores.yml`. Nunca rode os dois primeiros no seu PC: eles se recusam fora de lá.

## Lançar

`node lancar.mjs` (ou dois cliques em `Lancar.bat`). Lança tudo o que está registrado no git e ainda não saiu, com **uma confirmação só: o PIN ou a digital**. Cancelou ali, nada saiu deste PC.
`node lancar.mjs --so-ver` só diz o que sairia e o que falta; `--ensaio` monta e testa tudo, e para antes do PIN.

1. Antes, registre a mudança com a versão nova: do mod no `mod.json`, do painel ou motor no `CSXS/manifest.xml`, do app no `tauri.conf.json`, `Cargo.toml` e `Cargo.lock`.
2. Escreva o que mudou em `mods/<id>/mudou.json`, de uma a cinco frases curtas, em `pt`, `en` e, de preferência, nos outros idiomas. Só a última versão. É o que aparece na página do mod no app,
   em "O que mudou" no painel e nas notas da página de download. Sem ele, mod com versão nova não sai.
3. Ele parte do que está no ar (`guardados/no-ar`), monta só o que mudou, roda os testes, assina, envia o código e a versão, e confere pelo site. O que não está registrado fica de fora, e ele diz o quê.

O Mac vai como está no ar. Mudou algo lá, refaça o pacote dele pelos passos abaixo e troque em `guardados/no-ar`. A versão anterior inteira fica em `guardados/no-ar-antes`.

## Gerar uma versão

À mão, do zero. No dia a dia, é o `lancar.mjs`.


`preparar.ps1` monta o app, os mods e os efeitos (precisa dos SDKs da Adobe) a partir do último commit, em `saida/`. `assinar.ps1` pede o PIN ou a digital do Windows (depois de `senhas.ps1 guardar`, uma vez só; antes disso, as duas senhas), assina, e
faz `saida/PrimeMod_<versão>_x64-setup.exe`, com o pacote dentro: é o que se entrega. `saida/pacote` é o mesmo mais o instalador: é dele que saem as
atualizações. Nenhum dos dois publica. Para instalar de uma pasta: `primemod.exe --de <pasta do pacote>`.

Para o Mac: `preparar.ps1 -EfeitosMac <pasta com os .zip dos efeitos de Mac>` e `assinar.ps1` deixam `saida/pacote-mac` assinado. O `.dmg` só nasce num Mac: ponha essa pasta na
raiz do ramo, com o nome `pacote-mac`, e o `instaladores.yml` faz o `.dmg` com ela em vez de uma chave de teste. O pacote só leva coisa pública; a chave não sai deste PC.

`prova.ps1 ligar | abrir | conferir | devolver` instala o pacote no Premiere deste PC com o modo de depuração desligado, e depois devolve a ligação de
desenvolvimento como estava.

`limpo.ps1` ensaia o pacote num Windows limpo: abre a Área Restrita, que instala, usa e desinstala o app sozinha, e deixa resultado e fotos em
`saida/limpo/resultado`. Lá não há Premiere: os mods funcionando num segundo PC são outro teste.

## Publicar e atualizar

O `lancar.mjs` já faz isto. Direto, para o que foi montado em `saida/`:

`node publicar.mjs --so-ver` confere o que está em `saida/` e diz o que mudaria para quem já tem. Sem o `--so-ver`, mostra o mesmo, pede que você escreva o nome da
versão e envia: só os instaladores para a página de download (`CakeDev4k/primemod`), e os arquivos da atualização para as versões de `CakeDev4k/primemod-app`. Com o do Mac: `--mac <PrimeMod_x_universal.dmg>`. Ele recusa mod que mudou de código e não subiu de
versão (ninguém receberia), lista mais velha que a publicada e código que ainda não está no GitHub.

- **Por onde passa.** O app e o painel pedem em `threshold-editor.com/primemod/versoes/…`, e o site só aponta para o GitHub (`next.config.ts`). Mudou de casa, muda lá,
  e não em cada computador.
- **O que vai.** Lá não cabem pastas: o painel e cada mod viram um `.pacote` (`../modspremiere/juntar.mjs`; quem abre é `origem.rs`). Ele não tem assinatura porque não
  precisa: a lista e os lacres, assinados, dizem o SHA-256 de tudo o que está dentro.
- **Sozinho.** Um minuto depois de o Premiere abrir, uma vez por dia, o painel escondido chama `primemod --sem-janela atualizar`. Ele procura, espera o Premiere fechar e troca
  só o que a pessoa já tinha inteiro. Nunca põe mod novo, não mexe em pasta de desenvolvimento e não pergunta nada: o que pede administrador (os efeitos) fica para
  a janela do app. O painel conta uma vez o que entrou (`app/atualizado.json`). Desliga em "Atualizar os mods sozinho", na página do teste.
- **Versão nova do próprio app** continua pelo botão dele; o painel avisa que há. No Mac não há painel escondido: atualiza ao abrir o app.

**Desligar um mod com defeito, sem publicar versão:** na pasta `modspremiere`, `node avisos.mjs desligar <id> --ate 0.3.1 --pt "o que acontece" --en "..."` e depois
`node avisos.mjs publicar`. Veja "Desligar à distância" no LEIA de lá.

## Imagens das animações (aba Mods)

- `src/som/rubber_duck.mp3`: o som do coelho em "Apoiar o projeto", de um pacote do dono. **Origem e licença não conferidas**: resolver antes de publicar.
- `src/img/coelho.webp`: personagem do Threshold Editor, a mesma imagem das prévias do PrimeSearch. Não entra na GPL do projeto: todos os
  direitos reservados.
- `neon`, `neon-filme`, `vortice`, `raios`, `ondas`: fundos do pack de edição do dono. **Origem e licença não conferidas:** conferir ou
  trocar antes de publicar o repositório ou o instalador. Não entram na GPL do projeto.
- `src/img/perfis`: fotos de perfil públicas do X de quem está nos créditos, baixadas em 31/12/2026. São de cada pessoa e não entram na GPL.
- A coroa é desenhada em `src/demo.js`.

## O que falta para distribuir

1. Assinatura reconhecida pelo Windows no instalador, no motor, no `carregar.exe`, nas DLLs dos mods e nos
   efeitos. Sem ela, o Controle Inteligente de Aplicativos recusa tudo onde estiver ligado, e a pergunta de administrador mostra
   "Fornecedor desconhecido".
   No Mac, sem a conta de desenvolvedor da Apple o `.dmg` baixado não abre com dois cliques: a pessoa precisa ir em Ajustes do Sistema,
   Privacidade e Segurança, e escolher "Abrir Mesmo Assim".
2. Publicar o site com os endereços de `/primemod/versoes`. Até lá o app funciona, e a procura por versões termina em nada, sem incomodar.
3. Ensaiar num segundo PC, e num Mac, com Premiere e sem as ferramentas de desenvolvimento.
4. A origem e a licença das imagens, acima.
5. A resposta do advogado, antes de abrir ao público.

Já feito em 29/12/2026: a chave e o certificado (`senhas.ps1`), o painel assinado aberto no Premiere 27.0.1 com a depuração desligada, e o
ensaio da 0.1.2 na Área Restrita, com o Controle Inteligente de Aplicativos desligado.

Licença: GPLv3, em `LICENCA`.

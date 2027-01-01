#!/bin/bash
# O .dmg de verdade num macOS que pode ser estragado: instala, usa e remove em cada situação. Só roda no GitHub Actions.
#   mac.sh <PrimeMod.dmg> <pasta do pacote> <pasta do pacote com app> <pasta do resultado>
# O Premiere e o instalador da Adobe aqui são de mentira. O Parenting e os efeitos funcionando no Premiere são outro teste.
set -u
[ -n "${GITHUB_ACTIONS:-}" ] || { echo 'Isto só roda no GitHub Actions.'; exit 1; }
DMG=$1; PACOTE=$2; COM_APP=$3; RES=$4; AQUI=$(cd "$(dirname "$0")" && pwd); mkdir -p "$RES"
APP=/Applications/PrimeMod.app; EXE="$APP/Contents/MacOS/primemod"
SUP="$HOME/Library/Application Support"; CEP="$SUP/Adobe/CEP/extensions"; PAINEL="$CEP/com.threshold.modspremiere"
MIDIA='/Library/Application Support/Adobe/Common/Plug-ins/7.0/MediaCore'; EFEITOS="$MIDIA/Threshold"
RUINS=0
diz() { echo "$1" | tee -a "$RES/resultado.txt"; }
ok() { if [ "$1" = 0 ]; then diz "  ok    $2"; else RUINS=$((RUINS + 1)); diz "  RUIM  $2"; fi; }
igual() { if [ "$2" = "$3" ]; then ok 0 "$1"; else ok 1 "$1: esperava '$3', veio '$2'"; fi; }
caso() { diz ""; diz "$1"; }
# O macOS não tem `timeout`, e aqui tudo pode ficar parado numa pergunta que ninguém responde.
prazo() { perl -e 'alarm shift; exec @ARGV' "$@"; }
# Roda sem janela: o código fica em C e o JSON em J.
app() { J=$(prazo 120 "$EXE" --sem-janela "$@" 2>>"$RES/erros.txt"); C=$?; }
campo() { printf '%s' "$J" | /usr/bin/python3 -c "import json,sys; j=json.load(sys.stdin); print($1)" 2>/dev/null; }
# Cada arquivo, o modo e o SHA-256 dele.
retrato() { for d in "$@"; do [ -e "$d" ] && find "$d" ! -name .DS_Store \( -type f -exec stat -f '%Lp' {} \; -exec shasum -a 256 {} \; -o -type l -print -o -type d -empty -print \); done | sort; }
modos() { for n in 9 10 11 12 13; do printf '%s=%s ' $n "$(defaults read com.adobe.CSXS.$n PlayerDebugMode 2>/dev/null || echo -)"; done; }
# O que está instalado é exatamente o do pacote.
inteiro() {
  /usr/bin/python3 - "$PACOTE" "${1:-$PAINEL}" "${2:-$EFEITOS}" <<'PY'
import hashlib, json, os, sys
pac, painel, efeitos = sys.argv[1:4]; l = json.load(open(pac + '/lista.json')); ruim = []
h = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest() if os.path.isfile(f) else ''
ruim += [f for f, s in l['painel']['arquivos'].items() if h(painel + '/' + f) != s]
tem = {os.path.relpath(os.path.join(d, f), painel) for d, _, fs in os.walk(painel) for f in fs if f != '.DS_Store'}
ruim += ['a mais: ' + f for f in tem - set(l['painel']['arquivos'])]
for m in l['mods']:
    for k in open(f"{pac}/mods/{m['id']}/lacre.txt"):
        if k.startswith('arquivo:'):
            f, s = k[8:].strip().rsplit('=', 1)
            if h(f"{efeitos}/{m['efeito']}/{f}") != s: ruim.append(f)
            x = os.stat(f"{efeitos}/{m['efeito']}/{f}").st_mode & 0o777 if os.path.exists(f"{efeitos}/{m['efeito']}/{f}") else 0
            if x != (0o755 if '/MacOS/' in f else 0o644): ruim.append(f + ' modo ' + oct(x))
print(', '.join(ruim[:5])); sys.exit(bool(ruim))
PY
}
senha() { sudo security authorizationdb write system.privilege.admin "$1" >/dev/null 2>&1; }

diz "macOS $(sw_vers -productVersion) $(uname -m), $(basename "$DMG") $(( $(stat -f %z "$DMG") / 1024 )) KB"
sudo security authorizationdb read system.privilege.admin >/tmp/senha.plist 2>/dev/null
mkdir -p "$CEP/outra.extensao/CSXS"; echo x > "$CEP/outra.extensao/CSXS/manifest.xml"; sudo mkdir -p "$MIDIA"; echo x | sudo tee "$MIDIA/Outro.plugin" >/dev/null
# A pessoa já tinha mexido nesse modo em duas versões.
defaults write com.adobe.CSXS.10 PlayerDebugMode 1; defaults write com.adobe.CSXS.11 PlayerDebugMode 0
ANTES=$(retrato "$SUP/Adobe" "$SUP/ThresholdMods" "$MIDIA"); MODOS=$(modos)

caso '1. O .dmg'
M=/tmp/dmg-primemod; hdiutil attach -nobrowse -readonly -quiet -mountpoint $M "$DMG"; ok $? 'abre'
ls -la $M | tee -a "$RES/dmg.txt"
[ -L $M/Applications ] && [ -d $M/PrimeMod.app ]; ok $? 'tem o app e o atalho para Aplicativos'
ditto $M/PrimeMod.app $APP; ok $? 'arrastar para Aplicativos'; hdiutil detach -quiet $M
igual 'chip Apple e Intel' "$(lipo -archs "$EXE" | tr ' ' '\n' | sort | xargs)" 'arm64 x86_64'
codesign --verify --deep --strict $APP; ok $? 'assinatura simples inteira'
igual 'macOS mais antigo aceito' "$(defaults read $APP/Contents/Info LSMinimumSystemVersion)" '11.0'
I=$(defaults read $APP/Contents/Info CFBundleIconFile); [ -s "$APP/Contents/Resources/${I%.icns}.icns" ]; ok $? "tem ícone ($I)"
[ -f $APP/Contents/Resources/pacote/lista.json ]; ok $? 'o painel e os efeitos vieram dentro'
prazo 60 arch -x86_64 "$EXE" --sem-janela estado >/tmp/intel.json 2>/dev/null; igual 'a parte do Intel roda' "$?" 0
xattr -w com.apple.quarantine "0081;$(printf '%x' "$(date +%s)");Safari;" $APP; diz "  mede  o que o Mac responde a quem baixou: $(spctl --assess --type execute $APP 2>&1 | tail -1)"; xattr -cr $APP

caso '2. Mac sem Premiere'
app estado; igual 'o app responde' "$C" 0; igual 'nenhum Premiere' "$(campo "len(j['estado']['premieres'])")" 0; igual 'é o do Mac' "$(campo "j['estado']['sistema']")" mac
QUANTOS=$(campo "len(j['estado']['mods'])")
if [ "$QUANTOS" != 0 ]; then
  # O pedido de senha de verdade aparece na tela, e aqui alguém o fecha no Cancelar.
  prazo 120 "$EXE" --sem-janela instalar >/tmp/recusa.json 2>>"$RES/erros.txt" & P=$!
  for _ in $(seq 40); do pgrep -x osascript >/dev/null && break; sleep 0.5; done; sleep 4; prazo 20 screencapture -x "$RES/senha.png"
  prazo 20 osascript -e 'tell application "System Events" to tell process "SecurityAgent" to click button "Cancel" of window 1' >/dev/null 2>&1 && diz '        fechado no Cancelar' || { prazo 20 osascript -e 'tell application "System Events" to key code 53' >/dev/null 2>&1; diz '        fechado com Esc'; }
  sleep 3; pgrep -x osascript >/dev/null && { diz '        nenhum dos dois serviu: encerrado à força'; pkill -x osascript; }
  wait $P; C=$?; J=$(cat /tmp/recusa.json); igual "sem a senha, os efeitos ficam de fora: $(campo "j['erro']")" "$C" 1
  [ -f "$PAINEL/CSXS/manifest.xml" ] && [ ! -e "$EFEITOS" ]; ok $? 'e o painel entra'
fi
senha allow
app instalar; igual "com a senha, entra tudo $(campo "j['erro']")" "$C" 0
E=$(inteiro); ok $? "painel e $QUANTOS efeitos iguais aos do pacote, com as permissões certas $E"
for p in "$EFEITOS"/*/*.plugin; do [ -e "$p" ] || continue; codesign --verify --strict "$p"; ok $? "$(basename "$p"): assinatura inteira depois de instalado"; plutil -lint -s "$p/Contents/Info.plist"; ok $? "$(basename "$p"): Info.plist"; igual "$(basename "$p"): do administrador" "$(stat -f %Su "$p")" root; done
igual 'nada com a quarentena da internet' "$(xattr -lr "$PAINEL" "$EFEITOS" 2>/dev/null | grep -c quarantine)" 0
if [ -f "$PAINEL/META-INF/signatures.xml" ]; then igual 'com assinatura, o modo de extensões fica como era' "$(modos)" "$MODOS"; igual 'e a tela não fala dele' "$(campo "j['estado']['modo']")" False
else igual 'o painel sem assinatura liga o modo que o Premiere pede' "$(modos)" '9=1 10=1 11=1 12=1 13=1 '; igual 'e a tela conta' "$(campo "j['estado']['modo']")" True; fi
[ -f "$PAINEL/gravador.ccx" ] && unzip -tq "$PAINEL/gravador.ccx" >/dev/null; ok $? 'gravador.ccx inteiro'
igual 'sem o Creative Cloud, o gravador fica para depois' "$(campo "j['gravador']")" sem-cc
app gravador; igual 'e diz por quê' "$C$(campo "'Creative Cloud' in j['erro']")" 1True

caso '3. Reinstalar por cima, e consertar'
A=$(retrato "$PAINEL" "$EFEITOS"); app instalar; igual 'instalar de novo' "$C" 0; [ "$A" = "$(retrato "$PAINEL" "$EFEITOS")" ]; ok $? 'nada mudou'
touch "$PAINEL/.DS_Store"; app estado; igual 'abrir a pasta no Finder não é estrago' "$(campo "j['estado']['painel']['situacao']")" ok
echo x >> "$PAINEL/js/painel.js"; [ "$QUANTOS" = 0 ] || sudo sh -c "echo x > \"\$(ls -d '$EFEITOS'/*/*.plugin | head -1)/Contents/a-mais\""
app estado; igual 'o app percebe o painel e o efeito' "$(campo "[j['estado']['painel']['situacao']]+[m['item']['situacao'] for m in j['estado']['mods']][:0 if $QUANTOS==0 else 9].count('estragado')*['estragado']")" "$([ "$QUANTOS" = 0 ] && echo "['estragado']" || echo "['estragado', 'estragado']")"
app instalar; E=$(inteiro); ok $? "conserta $E"

caso '4. O Premiere de Mac'
cat > /tmp/p.c <<'C'
#include <unistd.h>
int main(void) { sleep(600); return 0; }
C
premiere() { local a="/Applications/$1/$1.app/Contents"; mkdir -p "$a/MacOS"; clang -o "$a/MacOS/$1" /tmp/p.c; printf '<?xml version="1.0"?><plist version="1.0"><dict><key>CFBundleShortVersionString</key><string>%s</string><key>CFBundleExecutable</key><string>%s</string></dict></plist>' "$2" "$1" > "$a/Info.plist"; [ -z "${3:-}" ] || plutil -convert binary1 "$a/Info.plist"; }
premiere 'Adobe Premiere Pro 2020' 14.9.0; app estado; igual 'só o 2020' "$(campo "','.join(j['estado']['premieres'])")" 14.9.0; igual 'o gravador não é oferecido' "$(campo "j['gravador']")" antigo
premiere 'Adobe Premiere Pro 2024' 24.0 binario; premiere 'Adobe Premiere 2027' 27.0.1
app estado; igual 'vários juntos' "$(campo "','.join(j['estado']['premieres'])")" 14.9.0,24.0.0,27.0.1
'/Applications/Adobe Premiere Pro 2020/Adobe Premiere Pro 2020.app/Contents/MacOS/Adobe Premiere Pro 2020' & P=$!; sleep 1
A=$(retrato "$PAINEL" "$EFEITOS" "$SUP/ThresholdMods"); for o in instalar remover gravador; do app $o; igual "aberto, não deixa $o" "$C" 2; done
[ "$A" = "$(retrato "$PAINEL" "$EFEITOS" "$SUP/ThresholdMods")" ]; ok $? 'nada mudou'; kill $P; wait $P 2>/dev/null

caso '5. O gravador, com um instalador da Adobe de mentira'
U='/Library/Application Support/Adobe/Adobe Desktop Common/RemoteComponents/UPI/UnifiedPluginInstallerAgent/UnifiedPluginInstallerAgent.app/Contents/MacOS'; sudo mkdir -p "$U"
sudo tee "$U/UnifiedPluginInstallerAgent" >/dev/null <<'C'
#!/bin/bash
echo "$@" >> /tmp/upia.txt; d="$HOME/Library/Application Support/Adobe/UXP/PluginsInfo/v1"; mkdir -p "$d"
[ "$1" = --install ] && [ -f "$2" ] && s='{"pluginId":"com.threshold.mods.gravador","status":"enabled"}'; echo "{\"plugins\":[${s:-}]}" > "$d/premierepro.json"
C
sudo chmod 755 "$U/UnifiedPluginInstallerAgent"
app estado; igual 'é oferecido' "$(campo "j['gravador']")" nao; app gravador; igual 'entra' "$C$(campo "j['gravador']")" 0sim; app tirar-gravador; igual 'sai' "$C$(campo "j['gravador']")" 0nao
diz "        pedidos à Adobe: $(tr '\n' ';' < /tmp/upia.txt)"; sudo rm -rf '/Library/Application Support/Adobe/Adobe Desktop Common'; rm -rf "$SUP/Adobe/UXP"

caso '6. Instalação cortada no meio'
app remover; igual 'remover antes' "$C" 0; N=0; R=0
for ms in 2 5 8 12 16 20 25 30 35 40 45 50 60 70 80 100 120 150 200 300 500; do
  [ -d "$PAINEL/js" ] && echo x >> "$PAINEL/js/painel.js"
  "$EXE" --sem-janela instalar >/dev/null 2>&1 & P=$!; perl -e "select undef,undef,undef,$ms/1000"
  if kill -9 $P 2>/dev/null; then N=$((N + 1)); fi; wait $P 2>/dev/null
  app instalar; E=$(inteiro) && [ "$C" = 0 ] || { R=$((R + 1)); diz "        depois de $ms ms: $(campo "j['erro']") $E"; }
  [ $((ms % 20)) = 0 ] && app remover
done
[ $N -ge 4 ] && [ $R = 0 ]; ok $? "$N cortes de verdade, e instalar de novo deixa tudo certo"
app instalar; igual 'sem sobras' "$(find "$SUP/ThresholdMods" -path '*trocas*' -type f ! -path '*guardado*' | wc -l | xargs)$(find "$EFEITOS" -name novo -o -name velho | wc -l | xargs)" 00

caso '7. Disco sem espaço, e pasta de usuário com acento e espaço'
hdiutil create -quiet -size 12m -fs HFS+ -volname 'João da Silva' /tmp/pequeno.dmg; hdiutil attach -quiet -nobrowse /tmp/pequeno.dmg
CASA='/Volumes/João da Silva'; CASA=$(ls -d /Volumes/Jo* | head -1); mkdir -p "$CASA/Library/Application Support"
dd if=/dev/zero of="$CASA/cheio" bs=64k 2>/dev/null; perl -e 'truncate($ARGV[0], (-s $ARGV[0]) - 300000)' "$CASA/cheio"
VELHO=$HOME; export HOME="$CASA"; app instalar; export HOME=$VELHO
igual 'diz que o disco está cheio' "$C$(campo "'disco' in j['erro']")" 1True; [ ! -e "$CASA/Library/Application Support/Adobe/CEP/extensions/com.threshold.modspremiere" ]; ok $? 'nada pela metade'
rm "$CASA/cheio"; export HOME="$CASA"; app instalar; export HOME=$VELHO; igual "com espaço, instala $(campo "j['erro']")" "$C" 0
E=$(inteiro "$CASA/Library/Application Support/Adobe/CEP/extensions/com.threshold.modspremiere"); ok $? "tudo certo na pasta com acento $E"
hdiutil detach -quiet -force "$CASA"

caso '8. A janela'
app instalar; "$EXE" > "$RES/app.txt" 2>&1 & P=$!; sleep 12
kill -0 $P 2>/dev/null; ok $? 'o app fica aberto'
grep -q 'pagina viva' "$RES/app.txt"; ok $? 'a página carregou e falou com o app'
prazo 20 screencapture -x "$RES/janela-1-idioma.png"
prazo 30 osascript -e 'tell application "System Events" to get {name, size} of every window of (first process whose name is "primemod" or name is "PrimeMod")' 2>&1 | tee "$RES/janelas.txt"
grep -q PrimeMod "$RES/janelas.txt"; ok $? 'a janela existe, com o nome certo'
kill $P; wait $P 2>/dev/null
# Com o idioma já escolhido, a lista aparece direto.
printf pt > "$SUP/ThresholdMods/idioma.txt"; open -a $APP; sleep 10; pgrep -x primemod >/dev/null; ok $? 'abre pelo Finder'
prazo 20 screencapture -x "$RES/janela-2-lista.png"; pkill -x primemod; sleep 1

caso '9. Atualizar o app por ele mesmo'
if [ -f "$COM_APP/lista.json" ]; then
T=$(stat -f %i "$EXE"); app app --de "$COM_APP"; igual "a versão nova entra $(campo "j['erro']")" "$C" 0; sleep 6
[ "$T" != "$(stat -f %i "$EXE")" ] && codesign --verify --deep --strict $APP; ok $? 'é outro app, inteiro'; pgrep -x primemod >/dev/null; ok $? 'e abre de novo sozinho'; pkill -x primemod; sleep 1
[ ! -e /Applications/PrimeMod.novo ] && [ ! -e /Applications/PrimeMod.velho ]; ok $? 'sem sobras'; app estado; igual 'o painel e os efeitos continuam' "$(campo "j['estado']['painel']['situacao']")" ok
else diz '        pulado: o pacote veio assinado, e aqui não há a chave para fazer outro'; fi

caso '10. Remover'
app remover; igual "remove $(campo "j['erro']")" "$C" 0; rm -f "$SUP/ThresholdMods/idioma.txt"; rmdir "$SUP/ThresholdMods" 2>/dev/null
D=$(diff <(echo "$ANTES") <(retrato "$SUP/Adobe" "$SUP/ThresholdMods" "$MIDIA")); ok $? "os arquivos são os de antes $D"
igual 'o modo de extensões também' "$(modos)" "$MODOS"
rm -rf $APP "$HOME/Library/WebKit/com.primemod.app" "$HOME/Library/Caches/com.primemod.app"
[ ! -s /tmp/senha.plist ] || sudo security authorizationdb write system.privilege.admin < /tmp/senha.plist >/dev/null 2>&1
diz ""; [ $RUINS = 0 ] && diz 'TUDO CERTO' || diz "RUIM: $RUINS"
[ -z "${GITHUB_STEP_SUMMARY:-}" ] || { echo '```'; cat "$RES/resultado.txt"; echo '```'; } >> "$GITHUB_STEP_SUMMARY"
[ $RUINS = 0 ]

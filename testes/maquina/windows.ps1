# O instalador de verdade num Windows que pode ser estragado: instala, usa e remove em cada situacao. So roda no GitHub Actions,
# numa maquina que some no fim. Nunca neste PC: ele mexe em Program Files, no registro e cria um usuario.
#   windows.ps1 -Instalador <setup.exe> -Pacote <pasta do pacote> -Resultado <pasta>
# O Premiere aqui e de mentira: um programa com o nome e a versao dele. Os mods funcionando no Premiere sao outro teste.
param([Parameter(Mandatory)][string] $Instalador, [Parameter(Mandatory)][string] $Pacote, [Parameter(Mandatory)][string] $Resultado)
$ErrorActionPreference = 'Stop'
if (!$env:GITHUB_ACTIONS) { Write-Host 'Isto so roda no GitHub Actions.'; exit 1 }
[Console]::OutputEncoding = [Text.Encoding]::UTF8; $OutputEncoding = [Text.Encoding]::UTF8
[void](New-Item -ItemType Directory -Force $Resultado)
$txt = "$Resultado\resultado.txt"; $ruins = 0
function Add-Linha([string] $t) { Write-Host $t; [IO.File]::AppendAllText($txt, "$t`r`n") }
function Show-Item([bool] $ok, [string] $t) { Add-Linha "$(if ($ok) { '  ok    ' } else { $script:ruins++; '  RUIM  ' })$t" }
function Start-Caso([string] $t) { Add-Linha "`r`n$t" }

$onde = "$env:LOCALAPPDATA\PrimeMod"; $exe = "$onde\primemod.exe"
$cep = "$env:APPDATA\Adobe\CEP\extensions"; $painel = "$cep\com.threshold.modspremiere"; $dados = "$env:LOCALAPPDATA\ThresholdMods"; $inst = "$dados\instalados"
$efeitos = "$env:ProgramFiles\Adobe\Common\Plug-ins\7.0\MediaCore\Threshold"; $adobe = "$env:ProgramFiles\Adobe"
$lista = Get-Content "$Pacote\lista.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$todos = @($lista.mods); $comEfeito = @($todos | Where-Object efeito)

# Roda sem janela e devolve o codigo e o JSON. Passa por arquivo: o app e um programa de janela, sem console.
function Invoke-App([string] $oque, [string[]] $mais = @(), [string] $app = $exe) {
  $s = [IO.Path]::GetTempFileName()
  $p = Start-Process $app (@('--sem-janela', $oque) + ($mais | ForEach-Object { "`"$_`"" })) -PassThru -Wait -RedirectStandardOutput $s
  $j = Get-Content $s -Raw -Encoding UTF8; Remove-Item $s
  [pscustomobject]@{ codigo = $p.ExitCode; json = $(if ($j) { $j | ConvertFrom-Json }) }
}
function Install-App([string[]] $o = @('/S')) { $p = Start-Process $Instalador $o -PassThru; if (!$p.WaitForExit(300000)) { throw 'o instalador nao terminou em 5 minutos' }; $p.ExitCode }
function Uninstall-App {
  # O desinstalador se copia para a pasta temporaria e o primeiro processo sai na hora: _?= faria ele rodar no lugar, e nao e como a pessoa usa.
  $p = Start-Process "$onde\uninstall.exe" '/S' -PassThru; [void]$p.WaitForExit(120000)
  foreach ($i in 1..60) { Start-Sleep -Milliseconds 500; if (!(Get-Process -Name 'Un_*', 'Un', 'uninstall' -ErrorAction SilentlyContinue)) { break } }
}
# Cada arquivo e o SHA-256 dele: e com isto que se compara o antes e o depois.
function Get-Retrato([string[]] $pastas) { $r = [ordered]@{}; foreach ($d in $pastas) { Get-ChildItem -LiteralPath $d -Recurse -File -Force -ErrorAction SilentlyContinue | Sort-Object FullName | ForEach-Object { $r[$_.FullName] = (Get-FileHash -LiteralPath $_.FullName).Hash } }; $r }
function Compare-Retrato($a, $b) { @($a.Keys | Where-Object { $b[$_] -ne $a[$_] }) + @($b.Keys | Where-Object { !$a.Contains($_) }) }
function Get-Registro { foreach ($k in 'HKCU:\Software', 'HKCU:\Software\Adobe', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall') { Get-ChildItem $k -ErrorAction SilentlyContinue | ForEach-Object Name } }
# O que esta instalado e exatamente o do pacote.
function Test-Inteiro([string] $painelAqui = $painel, [string] $instAqui = $inst, [switch] $SemEfeito) {
  $erros = @()
  foreach ($f in $lista.painel.arquivos.PSObject.Properties) { $a = "$painelAqui\$($f.Name)"; if (!(Test-Path -LiteralPath $a) -or (Get-FileHash -LiteralPath $a).Hash -ne $f.Value) { $erros += $f.Name } }
  if (@(Get-ChildItem -LiteralPath $painelAqui -Recurse -File).Count -ne @($lista.painel.arquivos.PSObject.Properties).Count) { $erros += 'arquivo a mais no painel' }
  foreach ($m in $todos) {
    if ($SemEfeito -and $m.efeito) { if (Test-Path -LiteralPath "$instAqui\$($m.id)") { $erros += "$($m.id) entrou" }; continue }
    foreach ($f in Get-ChildItem -LiteralPath "$Pacote\mods\$($m.id)" -File) { $a = "$instAqui\$($m.id)\$($f.Name)"; if (!(Test-Path -LiteralPath $a) -or (Get-FileHash -LiteralPath $a).Hash -ne (Get-FileHash -LiteralPath $f.FullName).Hash) { $erros += "$($m.id)/$($f.Name)" } }
    if ($m.efeito) { $a = "$efeitos\$($m.efeito)\$($m.efeito).aex"; if (!(Test-Path -LiteralPath $a) -or (Get-FileHash -LiteralPath $a).Hash -ne (Get-FileHash -LiteralPath "$Pacote\mods\$($m.id)\$($m.efeito).aex").Hash) { $erros += "$($m.efeito).aex" } }
  }
  if ($erros) { Add-Linha "        $($erros[0..4] -join ', ')" }
  !$erros
}
# Um programa que so espera, com o nome e a versao do Premiere.
$csc = "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
function New-Premiere([string] $pasta, [string] $versao) {
  [void](New-Item -ItemType Directory -Force $pasta); $c = "$env:TEMP\p.cs"
  [IO.File]::WriteAllText($c, "[assembly: System.Reflection.AssemblyFileVersion(`"$versao`")] class P { static void Main() { System.Threading.Thread.Sleep(600000); } }")
  & $csc /nologo /target:winexe "/out:$pasta\Adobe Premiere Pro.exe" $c | Out-Null
  if ($LASTEXITCODE) { throw 'nao consegui fazer o Premiere de mentira' }
}

try {
  $so = Get-CimInstance Win32_OperatingSystem
  Add-Linha "$($so.Caption), versao $($so.Version). Instalador: $(Split-Path $Instalador -Leaf), $([math]::Round((Get-Item $Instalador).Length / 1MB, 1)) MB. $($todos.Count) mods, $($comEfeito.Count) com efeito"
  [void](New-Item -ItemType Directory -Force $cep, "$adobe\Common\Plug-ins\7.0\MediaCore")
  # O que ja estava la e e de outra pessoa.
  [void](New-Item -ItemType Directory -Force "$cep\outra.extensao\CSXS"); 'x' | Set-Content "$cep\outra.extensao\CSXS\manifest.xml"; 'x' | Set-Content "$adobe\Common\Plug-ins\7.0\MediaCore\Outro.aex"
  $guarda = @($cep, "$adobe\Common", "$env:LOCALAPPDATA\ThresholdMods", "$env:APPDATA\ThresholdMods", $onde, "$env:APPDATA\Microsoft\Windows\Start Menu", "$env:USERPROFILE\Desktop", "$env:LOCALAPPDATA\com.primemod.app")
  $antes = Get-Retrato $guarda; $regAntes = @(Get-Registro)

  Start-Caso '1. PC sem Premiere'
  Show-Item ((Install-App) -eq 0 -and (Test-Path $exe)) 'o instalador termina e o app esta no lugar'
  Show-Item (Test-Path "$onde\pacote\lista.json") 'os mods vieram dentro do instalador'
  $r = Invoke-App 'estado'; Show-Item ($r.codigo -eq 0 -and $r.json.estado.premieres.Count -eq 0 -and $r.json.estado.painel.situacao -eq 'ausente') 'o app abre e diz que nao ha Premiere'
  Show-Item ((Invoke-App 'tem').codigo -eq 3) 'nada instalado ainda'
  $r = Invoke-App 'instalar'; Show-Item ($r.codigo -eq 0) "instala mesmo assim $($r.json.erro)"
  Show-Item (Test-Inteiro) "painel, $($todos.Count) mods e $($comEfeito.Count) efeitos iguais aos do pacote"
  $r = Invoke-App 'estado'; Show-Item (!($r.json.estado.mods | Where-Object { $_.item.situacao -ne 'ok' }) -and $r.json.estado.painel.situacao -eq 'ok') 'o app ve tudo certo'

  Start-Caso '2. Reinstalar por cima'
  $a = Get-Retrato @($painel, $inst, $efeitos)
  Show-Item ((Install-App) -eq 0) 'o instalador roda de novo'
  Show-Item ((Invoke-App 'instalar').codigo -eq 0) 'instalar de novo'
  Show-Item (!(Compare-Retrato $a (Get-Retrato @($painel, $inst, $efeitos)))) 'nada mudou'

  Start-Caso '3. Arquivo estragado e conserto'
  $dll = "$inst\$($todos[0].id)\mod.dll"; [IO.File]::AppendAllText($dll, 'x'); Remove-Item "$painel\js\painel.js"; Remove-Item -Recurse $efeitos
  $r = Invoke-App 'estado'; $m = $r.json.estado.mods | Where-Object id -eq $todos[0].id
  Show-Item ($m.item.situacao -eq 'estragado' -and $r.json.estado.painel.situacao -eq 'estragado' -and !($r.json.estado.mods | Where-Object { $_.efeito -and $_.item.situacao -ne 'estragado' })) 'o app percebe o mod, o painel e os efeitos'
  Show-Item ((Invoke-App 'instalar').codigo -eq 0 -and (Test-Inteiro)) 'conserta tudo'

  Start-Caso '4. Desinstalar'
  Uninstall-App
  Show-Item (!(Test-Path $exe)) 'o app saiu'
  $d = Compare-Retrato $antes (Get-Retrato $guarda); Show-Item (!$d) "nenhum arquivo a mais ou a menos do que antes $($d -join ', ')"
  $d = @(Get-Registro | Where-Object { $_ -notin $regAntes }); Show-Item (!$d) "registro como antes $($d -join ', ')"
  Show-Item ((Test-Path "$cep\outra.extensao\CSXS\manifest.xml") -and (Test-Path "$adobe\Common\Plug-ins\7.0\MediaCore\Outro.aex")) 'o que era de outros ficou'
  [void](Install-App); [void](Invoke-App 'estado'); Uninstall-App
  $d = Compare-Retrato $antes (Get-Retrato $guarda); Show-Item (!$d) "quem so abriu o app e desistiu tambem nao fica com nada $($d -join ', ')"

  Start-Caso '5. So o Premiere 2020 (14.9)'
  New-Premiere "$adobe\Adobe Premiere Pro 2020" '14.9.0.52'
  [void](Install-App); $r = Invoke-App 'estado'
  Show-Item (($r.json.estado.premieres -join ',') -eq '14.9.0') "reconhece a versao: $($r.json.estado.premieres -join ', ')"
  Show-Item ($r.json.gravador -eq 'antigo') "o gravador nao e oferecido, porque pede o 25.6: $($r.json.gravador)"
  $fora = @($r.json.estado.mods | Where-Object premiere)
  Add-Linha "        fora do 14.9 pelo mod.json: $(($fora | ForEach-Object { "$($_.nome) ($($_.premiere))" }) -join ', ')"
  $r = Invoke-App 'instalar'; Show-Item ($r.codigo -eq 0) "instala sem erro $($r.json.erro)"
  $tem = @(Get-ChildItem $inst -Directory).Count; Show-Item ($tem -eq $todos.Count - $fora.Count) "$tem mods entram, e os que nao servem ficam de fora"
  [xml] $x = Get-Content "$painel\CSXS\manifest.xml" -Encoding UTF8; $h = $x.ExtensionManifest.ExecutionEnvironment.HostList.Host.Version; $c = $x.ExtensionManifest.ExecutionEnvironment.RequiredRuntimeList.RequiredRuntime.Version
  Show-Item ([version]($h.Trim('[]').Split(',')[0]) -le [version]'14.9' -and [version]$c -le [version]'10.0') "o painel aceita este Premiere (PPRO $h, CSXS $c)"

  Start-Caso '6. Varias versoes juntas, uma delas em outro disco'
  New-Premiere "$adobe\Adobe Premiere Pro 2024" '24.0.0.58'; New-Premiere "$adobe\Adobe Premiere Pro 2026" '26.5.0.99'; New-Premiere 'C:\Outro lugar\Adobe Premiere Pro 2027' '27.0.1.7'
  [void](New-Item -Force 'HKLM:\SOFTWARE\Adobe\Premiere Pro\27.0'); Set-ItemProperty 'HKLM:\SOFTWARE\Adobe\Premiere Pro\27.0' PluginInstallPath 'C:\Outro lugar\Adobe Premiere Pro 2027\Plug-ins\Common'
  $r = Invoke-App 'estado'; Show-Item (($r.json.estado.premieres -join ',') -eq '14.9.0,24.0.0,26.5.0,27.0.1') "acha as quatro: $($r.json.estado.premieres -join ', ')"
  Show-Item ($r.json.gravador -eq 'sem-cc') 'com o 27, o gravador volta a ser possivel (falta so o Creative Cloud)'
  $r = Invoke-App 'instalar'; Show-Item ($r.codigo -eq 0 -and (Test-Inteiro)) 'agora entram todos'
  $r = Invoke-App 'gravador'; Show-Item ($r.codigo -eq 1 -and $r.json.erro -match 'Creative Cloud') "sem o Creative Cloud, diz por que: $($r.json.erro)"

  Start-Caso '7. Premiere aberto'
  $p = Start-Process "$adobe\Adobe Premiere Pro 2020\Adobe Premiere Pro.exe" -PassThru; Start-Sleep 1
  $a = Get-Retrato @($painel, $inst, $efeitos)
  foreach ($o in 'instalar', 'remover', 'gravador') { $r = Invoke-App $o; Show-Item ($r.codigo -eq 2 -and $r.json.erro -match 'Feche o Premiere') "${o}: recusa ($($r.json.erro))" }
  Uninstall-App; Show-Item (Test-Path $exe) 'o desinstalador nao larga os mods sem dono: o app fica'
  Show-Item (!(Compare-Retrato $a (Get-Retrato @($painel, $inst, $efeitos)))) 'nada mudou'
  Stop-Process -Id $p.Id -Force; [void]$p.WaitForExit(10000)

  Start-Caso '8. Instalacao cortada no meio'
  [void](Invoke-App 'remover'); $ruimAqui = 0; $cortes = 0
  foreach ($ms in 5, 15, 30, 45, 60, 80, 100, 130, 160, 200, 250, 300, 400, 550, 700, 900, 1200, 1600, 2100, 2800) {
    # Alternando: de nada para tudo, e consertando por cima do que esta estragado.
    if (Test-Path "$painel\js") { [IO.File]::AppendAllText("$painel\js\painel.js", 'x') }
    $p = Start-Process $exe '--sem-janela', 'instalar' -PassThru; Start-Sleep -Milliseconds $ms
    if (!$p.HasExited) { $cortes++; Stop-Process -Id $p.Id -Force; [void]$p.WaitForExit(10000) }
    $r = Invoke-App 'estado'
    if ($r.codigo -or @($r.json.estado.mods | Where-Object { $_.item.situacao -notin 'ok', 'ausente' -and !$_.efeito })) { $ruimAqui++; Add-Linha "        depois de $ms ms: $($r.json | ConvertTo-Json -Compress -Depth 3)" }
    $r = Invoke-App 'instalar'; if ($r.codigo -or !(Test-Inteiro)) { $ruimAqui++; Add-Linha "        depois de $ms ms nao voltou: $($r.json.erro)" }
    if ($ms % 100 -eq 0) { [void](Invoke-App 'remover') }
  }
  Show-Item ($cortes -ge 5 -and !$ruimAqui) "$cortes cortes de verdade: nenhum mod pela metade, e instalar de novo deixa tudo certo"
  $sobra = @(Get-ChildItem "$dados\trocas", "$env:APPDATA\ThresholdMods\trocas" -Recurse -File -ErrorAction SilentlyContinue | Where-Object FullName -notmatch '\\guardado\\'); Show-Item (!$sobra) "sem sobras na pasta de trocas $($sobra.Count)"

  Start-Caso '9. Atualizar o app por ele mesmo'
  [void](Invoke-App 'instalar'); $a = Get-Retrato @($painel, $inst, $efeitos); $t = (Get-Item $exe).LastWriteTime
  $novo = Get-Content "$Pacote-com-app\lista.json" -Raw -Encoding UTF8 | ConvertFrom-Json
  $c = Install-App @('/P', '/R', '/UPDATE'); Start-Sleep 3
  $vivo = Get-Process primemod -ErrorAction SilentlyContinue
  Show-Item ($c -eq 0 -and $vivo) "o instalador $($novo.app.versao) entra por cima e o app abre de novo"; $vivo | Stop-Process -Force
  Show-Item (!(Compare-Retrato $a (Get-Retrato @($painel, $inst, $efeitos)))) 'os mods continuam la: o desinstalador nao foi chamado'

  Start-Caso '10. Disco sem espaco'
  $vhd = "$env:RUNNER_TEMP\pequeno.vhdx"; "create vdisk file=`"$vhd`" maximum=60 type=expandable`nselect vdisk file=`"$vhd`"`nattach vdisk`ncreate partition primary`nformat fs=ntfs quick label=pequeno`nassign letter=V" | Set-Content "$env:TEMP\d.txt"
  & diskpart /s "$env:TEMP\d.txt" | Out-Null
  $era = $env:APPDATA, $env:LOCALAPPDATA; $env:APPDATA = 'V:\Roaming'; $env:LOCALAPPDATA = 'V:\Local'
  try {
    [void](New-Item -ItemType Directory -Force 'V:\Roaming', 'V:\Local')
    $livre = (Get-PSDrive V).Free; $f = [IO.File]::Create('V:\cheio'); $f.SetLength($livre - 3MB); $f.Close()
    $r = Invoke-App 'instalar'; Show-Item ($r.codigo -eq 1 -and $r.json.erro -match 'disco') "diz que o disco esta cheio: $($r.json.erro)"
    Show-Item (!(Test-Path 'V:\Roaming\Adobe\CEP\extensions\com.threshold.modspremiere') -and !(Get-ChildItem 'V:\Local\ThresholdMods\instalados', 'V:\Local\ThresholdMods\trocas' -Recurse -File -ErrorAction SilentlyContinue)) 'nada pela metade'
    Remove-Item 'V:\cheio'; $r = Invoke-App 'instalar'
    Show-Item ($r.codigo -eq 0 -and (Test-Inteiro 'V:\Roaming\Adobe\CEP\extensions\com.threshold.modspremiere' 'V:\Local\ThresholdMods\instalados')) "com espaco, instala $($r.json.erro)"
    [void](Invoke-App 'remover')
  } finally { $env:APPDATA, $env:LOCALAPPDATA = $era; "select vdisk file=`"$vhd`"`ndetach vdisk" | Set-Content "$env:TEMP\d.txt"; & diskpart /s "$env:TEMP\d.txt" | Out-Null }

  Start-Caso '11. Usuario com acento e espaco no nome'
  [void](Invoke-App 'instalar'); Uninstall-App
  $nome = 'João d''Ávila Reis'; $senha = [guid]::NewGuid().ToString('N') + 'aA1!'; $seg = ConvertTo-SecureString $senha -AsPlainText -Force
  [void](New-LocalUser $nome -Password $seg -FullName $nome); Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $nome
  $cred = [pscredential]::new("$env:COMPUTERNAME\$nome", $seg); $pub = 'C:\Users\Public\ensaio'; [void](New-Item -ItemType Directory -Force $pub); Copy-Item $Instalador "$pub\setup.exe"
  Copy-Item "$PSScriptRoot\outro-usuario.ps1" $pub
  # Quem nao e administrador recebe um nao direto, como se fechasse a pergunta: aqui ninguem a responderia.
  Set-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' ConsentPromptBehaviorUser 0 -Type DWord
  & icacls $pub /grant '*S-1-5-32-545:(OI)(CI)M' /T /Q | Out-Null
  function Invoke-Outro([string] $fase) {
    $p = Start-Process powershell.exe "-NoProfile -ExecutionPolicy Bypass -File $pub\outro-usuario.ps1 $fase" -Credential $cred -LoadUserProfile -WorkingDirectory $pub -PassThru -WindowStyle Hidden
    if (!$p.WaitForExit(300000)) { throw "$fase nao terminou em 5 minutos" }
    Get-Content "$pub\$fase.json" -Raw -Encoding UTF8 | ConvertFrom-Json
  }
  $r = Invoke-Outro 'instalar'
  Show-Item ($r.casa -match 'João') "a pasta da pessoa: $($r.casa)"
  Show-Item ($r.instalador -eq 0 -and $r.app) 'o instalador roda sem administrador'
  $pa = "$($r.roaming)\Adobe\CEP\extensions\com.threshold.modspremiere"; $ia = "$($r.local)\ThresholdMods\instalados"
  # Sem ser administrador, a pasta da Adobe recusa: ficam de fora so os mods que trazem efeito.
  Show-Item ($r.codigo -eq 1 -and $r.erro -match 'Ficou de fora' -and (Test-Inteiro $pa $ia -SemEfeito)) "sem permissao para os efeitos, o resto entra: $($r.erro)"
  Add-LocalGroupMember -SID 'S-1-5-32-544' -Member $nome
  $r = Invoke-Outro 'completar'; Show-Item ($r.codigo -eq 0 -and (Test-Inteiro $pa $ia)) "com permissao, entra tudo $($r.erro)"
  $r = Invoke-Outro 'remover'
  Show-Item (!$r.app -and !(Test-Path -LiteralPath $pa) -and !(Test-Path -LiteralPath "$($r.local)\ThresholdMods") -and !(Test-Path $efeitos)) 'desinstalar tira tudo'

  Start-Caso '12. PC sem o WebView2, como muito Windows 10'
  $wv = "${env:ProgramFiles(x86)}\Microsoft\EdgeWebView\Application"; function Get-WebView { @(Get-ChildItem $wv, "$env:LOCALAPPDATA\Microsoft\EdgeWebView\Application" -Recurse -Depth 1 -Filter msedgewebview2.exe -ErrorAction SilentlyContinue)[0] }
  $tira = @(Get-ChildItem "$wv\*\Installer\setup.exe" -ErrorAction SilentlyContinue)[0]
  if ($tira) { $p = Start-Process $tira.FullName '--uninstall --msedgewebview --system-level --verbose-logging --force-uninstall' -PassThru; [void]$p.WaitForExit(120000); Start-Sleep 5 }
  if (Get-WebView) { Add-Linha '        nao deu para tirar o WebView2 desta maquina: caso pulado' }
  else {
    Add-Linha '        WebView2 tirado da maquina'
    Show-Item ((Install-App) -eq 0) 'o instalador termina'; Show-Item ([bool](Get-WebView)) "e traz o WebView2: $((Get-WebView).Directory.Name)"
  }

  Start-Caso '13. A janela, clicada como uma pessoa'
  [void](Install-App)
  # Aqui tudo roda como administrador, e assim o WebView2 so aceita a porta de teste vinda do registro da maquina.
  $k = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'; [void](New-Item $k -Force); Set-ItemProperty $k 'primemod.exe' '--remote-debugging-port=9871'
  $r = & node "$PSScriptRoot\..\..\limpo\dirigir.mjs" $exe $Pacote $cep $dados $Resultado 2>&1 | ForEach-Object { "$_" }; $c = $LASTEXITCODE
  $r | ForEach-Object { Add-Linha $_ }; $ruins += @($r -match '^  RUIM').Count; Show-Item ($c -eq 0) 'a janela foi ate o fim'
  Uninstall-App
  $d = Compare-Retrato $antes (Get-Retrato $guarda); Show-Item (!$d) "no fim de tudo, os arquivos sao os de antes $($d -join ', ')"
} catch { Show-Item $false "parou: $_ $($_.ScriptStackTrace)" }
Add-Linha "`r`n$(if ($ruins) { "RUIM: $ruins" } else { 'TUDO CERTO' })"
if ($env:GITHUB_STEP_SUMMARY) { "``````", (Get-Content $txt -Encoding UTF8), "``````" | Out-File $env:GITHUB_STEP_SUMMARY -Encoding utf8 -Append }
exit [int][bool]$ruins

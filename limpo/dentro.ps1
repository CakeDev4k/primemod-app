# Roda dentro da Area Restrita, chamado pelo limpo.ps1.
$ErrorActionPreference = 'Continue'
$pacote = 'C:\ensaio\pacote'; $fer = 'C:\ensaio\ferramentas'; $res = 'C:\ensaio\resultado'; $txt = "$res\resultado.txt"
if ($env:USERNAME -ne 'WDAGUtilityAccount') { Write-Host 'Isto so roda na Area Restrita.'; exit 1 }
function Add-Linha([string] $t) { Write-Host $t; [IO.File]::AppendAllText($txt, "$t`r`n") }
function Show-Item([bool] $ok, [string] $t) { Add-Linha "$(if ($ok) { '  ok    ' } else { '  RUIM  ' })$t" }
function Get-WebView { foreach ($k in 'HKLM:\SOFTWARE\WOW6432Node', 'HKCU:\Software') { $v = (Get-ItemProperty "$k\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue).pv; if ($v -and $v -ne '0.0.0.0') { return $v } } }
function Test-Pacote { & "$fer\node.exe" "$fer\medir.mjs" $pacote 2>&1 | ForEach-Object { "$_" }; $script:recusou = $LASTEXITCODE }
# Defeito da Area Restrita, nao de um Windows comum: os arquivos do WebView2 vem deste PC, ja atualizados, e o registro vem da
# imagem antiga e aponta para uma versao que nao esta la. Sem acertar, nenhum app que usa WebView2 abre aqui dentro.
function Repair-WebView {
  $k = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate'; $id = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'; $d = "${env:ProgramFiles(x86)}\Microsoft\EdgeWebView\Application"
  $diz = Get-WebView; if (!$diz -or (Test-Path "$d\$diz\msedgewebview2.exe")) { return }
  $tem = Get-ChildItem $d -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path "$($_.FullName)\msedgewebview2.exe" } | Select-Object -Last 1
  if (!$tem) { return }
  foreach ($c in 'Clients', 'ClientState') { Set-ItemProperty "$k\$c\$id" pv $tem.Name }
  Set-ItemProperty "$k\ClientState\$id" EBWebView $tem.FullName
  "  a Area Restrita dizia ter o WebView2 $diz, mas tem o $($tem.Name): registro acertado aqui dentro"
}
# Basta saber se o Windows deixa o processo nascer: ele e encerrado em seguida.
function Test-Instalador {
  $c = "$env:TEMP\prova-$([guid]::NewGuid().ToString('N')).exe"; Copy-Item $exe.FullName $c
  try { $p = Start-Process $c -PassThru -ErrorAction Stop; Stop-Process -Id $p.Id -Force; '  entrou    instalador' } catch { $script:recusou++; '  recusado  instalador' }
}
$ci = 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy'
function Get-Protecao { [int](Get-ItemProperty $ci -ErrorAction SilentlyContinue).VerifiedAndReputablePolicyState }
$onde = "$env:LOCALAPPDATA\PrimeMod"; $reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimeMod'
function Get-Atalho { @(Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu", "$env:USERPROFILE\Desktop" -Recurse -Filter 'PrimeMod*.lnk' -ErrorAction SilentlyContinue) }
[Console]::OutputEncoding = [Text.Encoding]::UTF8  # as mensagens do node vem com acento
try {
  Add-Linha "Windows $([Environment]::OSVersion.Version), WebView2 antes: $(if ($w = Get-WebView) { $w } else { 'nao tem' })"
  Repair-WebView | ForEach-Object { Add-Linha $_ }
  $exe = @(Get-ChildItem $pacote -Filter 'PrimeMod_*_x64-setup.exe')[0]
  $n = Get-Protecao; Add-Linha "Controle Inteligente de Aplicativos: $(@('desligado', 'ligado', 'em avaliacao')[$n])"
  if ($n) {
    @(Test-Pacote) + @(Test-Instalador) | ForEach-Object { Add-Linha $_ }
    Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-CodeIntegrity/Operational'; Id = 3076, 3077, 3033 } -ErrorAction SilentlyContinue | ForEach-Object { "$($_.TimeCreated) $($_.Id) $($_.Message)" } | Out-File "$res\eventos.txt" -Encoding utf8

    # So existe aqui dentro: a Area Restrita some ao fechar, e a guarda do comeco impede de rodar em outro Windows.
    Add-Linha 'Desligando a protecao, so na Area Restrita'
    Set-ItemProperty $ci VerifiedAndReputablePolicyState 0 -Type DWord
    & "$env:SystemRoot\System32\CiTool.exe" --refresh -json | Out-Null
    $fim = (Get-Date).AddMinutes(6); $pediu = $false; Start-Sleep 5
    while ($true) {
      $t = @(Test-Pacote) + @(Test-Instalador)
      if (!$recusou -or (Get-Date) -gt $fim) { break }
      if (!$pediu -and (Get-Date) -gt $fim.AddMinutes(-5)) {
        $pediu = $true; Add-Linha '  PRECISA DE VOCE: na janela que abriu dentro da Area Restrita, marque Desativado no Controle Inteligente de Aplicativos'
        Start-Process 'windowsdefender://smartapp'
      }
      Start-Sleep 5
    }
    $t | ForEach-Object { Add-Linha $_ }
    if ($recusou) { throw 'a protecao continuou ligada' }
  }
  Add-Linha 'Instalador'
  $c = "$env:TEMP\$($exe.Name)"; Copy-Item $exe.FullName $c; $p = Start-Process $c '/S' -PassThru
  if (!$p.WaitForExit(300000)) { Show-Item $false 'o instalador nao terminou em 5 minutos'; throw 'parou' }
  Show-Item ($p.ExitCode -eq 0) "terminou (codigo $($p.ExitCode))"
  Show-Item (Test-Path "$onde\primemod.exe") 'app no lugar'
  Show-Item (Test-Path $reg) 'aparece em Aplicativos instalados'
  Show-Item ([bool](Get-Atalho)) 'atalho criado'
  Show-Item ([bool](Get-WebView)) "WebView2 depois: $(Get-WebView)"

  Add-Linha 'App'
  # Aqui tudo roda como administrador, e assim o WebView2 so aceita a porta de teste vinda do registro da maquina.
  $k = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'; [void](New-Item $k -Force); Set-ItemProperty $k 'primemod.exe' '--remote-debugging-port=9871'
  & "$fer\node.exe" "$fer\dirigir.mjs" "$onde\primemod.exe" $pacote "$env:APPDATA\Adobe\CEP\extensions" "$env:LOCALAPPDATA\ThresholdMods" $res 2>&1 | ForEach-Object { Add-Linha "$_" }
  if ($LASTEXITCODE) { Show-Item $false "o teste do app parou (codigo $LASTEXITCODE)" }

  Add-Linha 'Desinstalar'
  $p = Start-Process "$onde\uninstall.exe" '/S' -PassThru; [void]$p.WaitForExit(60000)
  foreach ($i in 1..30) { if (!(Test-Path $onde) -and !(Test-Path $reg)) { break }; Start-Sleep 1 }
  Show-Item (!(Test-Path "$onde\primemod.exe")) 'app removido'
  Show-Item (!(Test-Path $reg)) 'saiu de Aplicativos instalados'
  Show-Item (!(Get-Atalho)) 'atalho removido'
  $sobra = @($onde, "$env:LOCALAPPDATA\com.primemod.app", "$env:LOCALAPPDATA\ThresholdMods", "$env:APPDATA\ThresholdMods", 'HKCU:\Software\ThresholdMods') | Where-Object { Test-Path $_ }
  Add-Linha "  sobrou: $(if ($sobra) { ($sobra | ForEach-Object { $_.Replace($env:LOCALAPPDATA, '%LOCALAPPDATA%').Replace($env:APPDATA, '%APPDATA%') }) -join ', ' } else { 'nada' })"
} catch { Show-Item $false "parou: $_" }
Add-Linha 'FIM'
Write-Host ''
Write-Host "Para ver o instalador como uma pessoa ve, abra $pacote e clique nele duas vezes."
Start-Process explorer.exe $pacote
while ($true) { Start-Sleep 3600 }

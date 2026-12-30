# Roda dentro da Area Restrita, chamado pelo limpo.ps1.
$ErrorActionPreference = 'Continue'
$pacote = 'C:\ensaio\pacote'; $fer = 'C:\ensaio\ferramentas'; $res = 'C:\ensaio\resultado'; $txt = "$res\resultado.txt"
if ($env:USERNAME -ne 'WDAGUtilityAccount') { Write-Host 'Isto so roda na Area Restrita.'; exit 1 }
function Add-Linha([string] $t) { Write-Host $t; [IO.File]::AppendAllText($txt, "$t`r`n") }
function Show-Item([bool] $ok, [string] $t) { Add-Linha "$(if ($ok) { '  ok    ' } else { '  RUIM  ' })$t" }
function Get-WebView { foreach ($k in 'HKLM:\SOFTWARE\WOW6432Node', 'HKCU:\Software') { $v = (Get-ItemProperty "$k\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue).pv; if ($v -and $v -ne '0.0.0.0') { return $v } } }
$onde = "$env:LOCALAPPDATA\PrimeMod"; $reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimeMod'
function Get-Atalho { @(Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu", "$env:USERPROFILE\Desktop" -Recurse -Filter 'PrimeMod*.lnk' -ErrorAction SilentlyContinue) }
try {
  Add-Linha "Windows $([Environment]::OSVersion.Version), WebView2 antes: $(if ($w = Get-WebView) { $w } else { 'nao tem' })"
  Add-Linha 'Instalador'
  $exe = @(Get-ChildItem $pacote -Filter 'PrimeMod_*_x64-setup.exe')[0]
  $p = Start-Process $exe.FullName '/S' -PassThru
  if (!$p.WaitForExit(300000)) { Show-Item $false 'o instalador nao terminou em 5 minutos'; throw 'parou' }
  Show-Item ($p.ExitCode -eq 0) "terminou sem pedir administrador (codigo $($p.ExitCode))"
  Show-Item (Test-Path "$onde\primemod.exe") 'app no lugar'
  Show-Item (Test-Path $reg) 'aparece em Aplicativos instalados'
  Show-Item ([bool](Get-Atalho)) 'atalho criado'
  Show-Item ([bool](Get-WebView)) "WebView2 depois: $(Get-WebView)"

  Add-Linha 'App'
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

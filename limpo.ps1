# Ensaio num Windows limpo: abre a Area Restrita, que mede o que o Controle Inteligente de Aplicativos
# recusa, desliga ele la dentro, instala o app, poe e tira os mods e desinstala, sozinha.
# Nada e instalado neste PC, e a Area Restrita apaga tudo ao fechar. Precisa do pacote assinado (assinar.ps1).
param([switch] $SoMontar)
$ErrorActionPreference = 'Stop'
function Stop-Aqui([string] $t) { Write-Host $t -ForegroundColor Yellow; exit 1 }
$pacote = "$PSScriptRoot\saida\pacote"; $d = "$PSScriptRoot\saida\limpo"
if (!(Test-Path -LiteralPath "$pacote\lista.assinatura")) { Stop-Aqui 'Falta o pacote assinado: rode assinar.ps1.' }
$caixa = "$env:SystemRoot\System32\WindowsSandbox.exe"
if (!(Test-Path -LiteralPath $caixa)) { Stop-Aqui 'A Area Restrita do Windows nao esta ligada neste PC.' }
if (!$SoMontar) {
  if (Get-Process -Name 'WindowsSandbox*' -ErrorAction SilentlyContinue | Where-Object Name -ne 'WindowsSandboxServer') { Stop-Aqui 'Feche a Area Restrita que ja esta aberta e rode de novo.' }
  if ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory -lt 4.5MB) { Stop-Aqui 'Pouca memoria livre para a Area Restrita. Feche o Premiere e rode de novo.' }
}
if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force }
[void](New-Item -ItemType Directory "$d\ferramentas", "$d\resultado")
Copy-Item "$PSScriptRoot\limpo\dentro.ps1", "$PSScriptRoot\limpo\dirigir.mjs", "$PSScriptRoot\limpo\medir.mjs", (Get-Command node.exe).Source "$d\ferramentas"

$x = [xml]'<Configuration><VGpu>Disable</VGpu><Networking>Enable</Networking><AudioInput>Disable</AudioInput><VideoInput>Disable</VideoInput><ClipboardRedirection>Disable</ClipboardRedirection><PrinterRedirection>Disable</PrinterRedirection><MemoryInMB>4096</MemoryInMB><MappedFolders/><LogonCommand><Command/></LogonCommand></Configuration>'
foreach ($m in @($pacote, 'pacote', 'true'), @("$d\ferramentas", 'ferramentas', 'true'), @("$d\resultado", 'resultado', 'false')) {
  $f = $x.CreateElement('MappedFolder')
  foreach ($c in @('HostFolder', $m[0]), @('SandboxFolder', "C:\ensaio\$($m[1])"), @('ReadOnly', $m[2])) { $e = $x.CreateElement($c[0]); $e.InnerText = $c[1]; [void]$f.AppendChild($e) }
  [void]$x.SelectSingleNode('//MappedFolders').AppendChild($f)
}
$x.SelectSingleNode('//Command').InnerText = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Normal -File C:\ensaio\ferramentas\dentro.ps1'
$x.Save("$d\ensaio.wsb")
if ($SoMontar) { Write-Host "Montado em $d"; return }

Start-Process -FilePath $caixa -ArgumentList "`"$d\ensaio.wsb`""
Write-Host 'A Area Restrita esta abrindo. Nao precisa clicar em nada: leva alguns minutos.'
$r = "$d\resultado\resultado.txt"; $fim = (Get-Date).AddMinutes(20); $lidas = 0
while ((Get-Date) -lt $fim) {
  Start-Sleep 2
  $t = @(if (Test-Path -LiteralPath $r) { try { Get-Content -LiteralPath $r -Encoding UTF8 -ErrorAction Stop } catch { } })
  for (; $lidas -lt $t.Count; $lidas++) { Write-Host $t[$lidas] -ForegroundColor $(if ($t[$lidas] -match '^  (RUIM|recusado|PRECISA)') { 'Yellow' } elseif ($t[$lidas] -match '^  ok') { 'Green' } else { 'Gray' }) }
  if ($t -match '^FIM') { Write-Host "Fotos em $d\resultado. Pode fechar a Area Restrita: ela apaga tudo que tem dentro."; exit [int][bool]($t -match '^  RUIM') }
}
Stop-Aqui 'Passaram 20 minutos sem terminar. Me mande a tela da Area Restrita.'

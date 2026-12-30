# Prova o painel assinado no Premiere deste PC, como no de outra pessoa, e depois devolve tudo.
#   prova.ps1 ligar      Premiere fechado. Desliga o modo de depuracao e a ligacao com a pasta do projeto, e abre o app
#   prova.ps1 abrir      Abre o app de novo, se a janela fechou ou ficou preta
#   prova.ps1 conferir   Premiere aberto, com o painel PrimeMod aberto
#   prova.ps1 devolver   Premiere fechado. Tira o que a prova instalou e volta tudo como estava
# Como estava fica anotado em prova-estado.json antes da primeira mudanca.
param(
  [Parameter(Mandatory)][ValidateSet('ligar', 'abrir', 'conferir', 'devolver')][string] $O,
  # So para o teste deste script:
  [string] $Cep, [string] $Local, [string] $Remoto, [string] $Csxs = 'HKCU:\Software\Adobe', [string] $Reg = 'HKCU:\Software\ThresholdMods',
  [string] $Estado, [string] $Programa = 'Adobe Premiere Pro', [string] $Log, [switch] $SemAbrir
)
$ErrorActionPreference = 'Stop'
if (!$Cep) { $Cep = "$env:APPDATA\Adobe\CEP\extensions" }
if (!$Local) { $Local = "$env:LOCALAPPDATA\ThresholdMods" }
if (!$Remoto) { $Remoto = "$env:APPDATA\ThresholdMods" }
if (!$Estado) { $Estado = "$PSScriptRoot\prova-estado.json" }
if (!$Log) { $Log = "$env:TEMP\CEP12-PPRO.log" }
$painel = "$Cep\com.threshold.modspremiere"
$pacote = "$PSScriptRoot\saida\pacote"
$app = "$PSScriptRoot\src-tauri\target\release\primemod.exe"

function Stop-Aqui([string] $t) { Write-Host $t -ForegroundColor Yellow; exit 1 }
function Test-Link([string] $p) { (Test-Path -LiteralPath $p) -and ((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) }
function Test-Aberto { [bool](Get-Process -Name "$Programa*" -ErrorAction SilentlyContinue) }
function Show-Item([bool] $ok, [string] $t) { if ($ok) { Write-Host "  ok    $t" -ForegroundColor Green } else { Write-Host "  RUIM  $t" -ForegroundColor Yellow; $script:ruins++ } }
# A janela do Windows que mostra a pagina as vezes nao nasce, e o app fica preto: confere e tenta de novo.
function Open-App {
  foreach ($vez in 1..3) {
    foreach ($p in Get-Process -Name primemod -ErrorAction SilentlyContinue | Where-Object Path -eq $app) {
      $nav = @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$($p.Id) and Name='msedgewebview2.exe'")
      [void]$p.CloseMainWindow(); if (!$p.WaitForExit(4000)) { Stop-Process -Id $p.Id -Force }
      foreach ($n in $nav) { Wait-Process -Id $n.ProcessId -Timeout 8 -ErrorAction SilentlyContinue }
    }
    $p = Start-Process -FilePath $app -ArgumentList '--de', "`"$pacote`"" -PassThru
    foreach ($i in 1..12) {
      Start-Sleep 1
      $nav = Get-CimInstance Win32_Process -Filter "ParentProcessId=$($p.Id) and Name='msedgewebview2.exe'" | Select-Object -First 1
      if ($nav -and (Get-CimInstance Win32_Process -Filter "ParentProcessId=$($nav.ProcessId)" | Where-Object CommandLine -like '*--type=renderer*')) { Write-Host 'App aberto.' -ForegroundColor Green; return }
    }
    Write-Host 'A janela do app nao carregou. Tentando de novo...' -ForegroundColor Yellow
  }
  Stop-Aqui 'O app nao abriu direito em 3 tentativas. Me mande esta tela. Para desfazer a prova: prova.ps1 devolver'
}
# As pastas que so existem porque a prova instalou.
$daProva = "$Local\instalados", "$Local\trocas", "$Local\app", "$Remoto\trocas"
$ruins = 0

if ($O -in 'ligar', 'devolver' -and (Test-Aberto)) { Stop-Aqui 'Feche o Premiere e rode de novo. Nada foi mudado.' }

if ($O -eq 'ligar') {
  if (Test-Path -LiteralPath $Estado) { Stop-Aqui 'A prova ja esta ligada. Para desfazer: prova.ps1 devolver' }
  if (!(Test-Path -LiteralPath "$pacote\lista.assinatura") -or !(Test-Path -LiteralPath $app)) { Stop-Aqui 'Falta o pacote assinado: rode preparar.ps1 e assinar.ps1. Nada foi mudado.' }
  if (!(Test-Link $painel)) { Stop-Aqui "Esperava uma ligacao em $painel. Nada foi mudado." }
  foreach ($p in $daProva) { if (Test-Path -LiteralPath $p) { Stop-Aqui "Ja existe $p, que nao e desta prova. Nada foi mudado." } }
  $alvo = [string]@((Get-Item -LiteralPath $painel -Force).Target)[0]
  if (!(Test-Path -LiteralPath "$alvo\CSXS\manifest.xml")) { Stop-Aqui 'Nao entendi para onde a ligacao aponta. Nada foi mudado.' }
  $dep = @(Get-ChildItem $Csxs -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -match '^CSXS\.\d+$' -and $_.GetValueNames() -contains 'PlayerDebugMode' } |
    ForEach-Object { @{ chave = $_.PSChildName; valor = [string]$_.GetValue('PlayerDebugMode'); tipo = [string]$_.GetValueKind('PlayerDebugMode') } })
  [IO.File]::WriteAllText($Estado, (@{ alvo = $alvo; depuracao = $dep } | ConvertTo-Json -Depth 4))
  foreach ($d in $dep) { Set-ItemProperty -LiteralPath "$Csxs\$($d.chave)" -Name PlayerDebugMode -Value 0 -Type $d.tipo }
  [IO.Directory]::Delete($painel, $false)  # so a ligacao: a pasta do projeto nao e tocada
  Write-Host 'Prova ligada.' -ForegroundColor Green
  Write-Host '1. No app que abriu, clique em Instalar tudo.'
  Write-Host '2. Abra o Premiere e va em Window > Extensions > PrimeMod.'
  Write-Host '3. Rode: prova.ps1 conferir'
  Write-Host 'Enquanto isso, as suas extensoes em desenvolvimento nao abrem. No fim, rode: prova.ps1 devolver'
  if (!$SemAbrir) { Open-App }
}

if ($O -eq 'abrir') {
  if (!(Test-Path -LiteralPath $Estado)) { Stop-Aqui 'A prova nao esta ligada.' }
  Open-App
}

if ($O -eq 'conferir') {
  if (!(Test-Path -LiteralPath $Estado)) { Stop-Aqui 'A prova nao esta ligada.' }
  if (!(Test-Aberto)) { Stop-Aqui 'Abra o Premiere e o painel PrimeMod antes.' }
  $e = [IO.File]::ReadAllText($Estado) | ConvertFrom-Json
  Show-Item (!@($e.depuracao | Where-Object { [string](Get-ItemProperty -LiteralPath "$Csxs\$($_.chave)").PlayerDebugMode -ne '0' })) 'modo de depuracao desligado'
  Show-Item ((Test-Path -LiteralPath "$painel\META-INF\signatures.xml") -and !(Test-Link $painel)) 'painel assinado instalado, sem ligacao com o projeto'
  $falha = @(if (Test-Path -LiteralPath $Log) { Get-Content -LiteralPath $Log -Tail 400 | Where-Object { $_ -match 'modspremiere' -and $_ -match 'Signature verification failed' } })
  Show-Item (!$falha) 'o Premiere nao reclamou da assinatura'
  $m = Get-ItemProperty -LiteralPath "$Reg\Motor" -ErrorAction SilentlyContinue
  $vivo = $m -and (Get-Process -Id ([int]$m.Pid) -ErrorAction SilentlyContinue).Name -like "$Programa*"
  Show-Item ($vivo -and $m.Pasta -eq "$painel\bin") 'motor do painel instalado dentro deste Premiere'
  $n = 0
  foreach ($d in Get-ChildItem -LiteralPath "$Local\instalados" -Directory -ErrorAction SilentlyContinue) {
    $n++
    $quer = (Get-ItemProperty -LiteralPath "$Reg\Config\$($d.Name)" -ErrorAction SilentlyContinue).Ligado -eq '1'
    $s = Get-ItemProperty -LiteralPath "$Reg\$($d.Name)" -ErrorAction SilentlyContinue
    $esta = if ($s -and $m -and $s.Pid -eq $m.Pid) { [string]$s.Motor } else { 'sem resposta' }
    Show-Item ($esta -eq $(if ($quer) { 'ligado' } else { 'desligado' })) "$($d.Name): $esta"
  }
  Show-Item ($n -gt 0) "$n mods instalados"
  if ($ruins) { Write-Host "$ruins ponto(s) ruim(ns). Me mande esta tela." -ForegroundColor Yellow; exit 1 }
  Write-Host 'Tudo certo. Feche o Premiere e rode: prova.ps1 devolver' -ForegroundColor Green
}

if ($O -eq 'devolver') {
  if (!(Test-Path -LiteralPath $Estado)) { Stop-Aqui 'Nao ha prova para desfazer. Nada foi mudado.' }
  if (Get-Process -Name primemod -ErrorAction SilentlyContinue) { Stop-Aqui 'Feche o app PrimeMod e rode de novo. Nada foi mudado.' }
  $e = [IO.File]::ReadAllText($Estado) | ConvertFrom-Json
  if ((Test-Path -LiteralPath $painel) -and !(Test-Link $painel)) {
    if ([IO.File]::ReadAllText("$painel\CSXS\manifest.xml") -notmatch 'ExtensionBundleId="com\.threshold\.modspremiere"') { Stop-Aqui "$painel nao e o PrimeMod: nao mexi" }
    Remove-Item -LiteralPath $painel -Recurse -Force
  }
  if (!(Test-Path -LiteralPath $painel)) { [void](New-Item -ItemType Directory -Force $Cep); [void](New-Item -ItemType Junction -Path $painel -Target $e.alvo) }
  foreach ($p in $daProva) { if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Recurse -Force } }
  foreach ($d in $e.depuracao) { Set-ItemProperty -LiteralPath "$Csxs\$($d.chave)" -Name PlayerDebugMode -Value $d.valor -Type $d.tipo }
  Show-Item ((Test-Link $painel) -and (Test-Path -LiteralPath "$painel\bin\mods")) 'ligacao com a pasta do projeto'
  Show-Item (!@($e.depuracao | Where-Object { [string](Get-ItemProperty -LiteralPath "$Csxs\$($_.chave)").PlayerDebugMode -ne $_.valor })) 'modo de depuracao como estava'
  if ($ruins) { Stop-Aqui 'Algo nao voltou. Rode de novo ou me mande esta tela.' }
  Remove-Item -LiteralPath $Estado
  if (Test-Path -LiteralPath "$env:ProgramFiles\Adobe\Common\Plug-ins\7.0\MediaCore\Threshold\PuppetPrime") { Write-Host 'O efeito Puppet Prime continua instalado. Para tirar: modspremiere\efeitos\puppet\instalar.ps1 -Remover' }
  Write-Host 'Tudo como estava antes da prova.' -ForegroundColor Green
}

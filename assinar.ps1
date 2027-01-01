# Assina o que o preparar.ps1 montou e faz o instalador, com o pacote assinado dentro. Nao publica.
# Pede o PIN ou a digital do Windows, se as senhas estao no cofre (senhas.ps1 guardar); senao, as duas senhas. So o dono confirma.
#   saida\PrimeMod_<versao>_x64-setup.exe  e o que se entrega; instala tudo sem internet
#   saida\pacote                           o mesmo, mais o instalador: e o que iria para o endereco das atualizacoes
#   saida\pacote-mac                       o do Mac, para entrar no .dmg (LEIA.md)
#   -SoMac: so o do Mac; o instalador e o pacote do Windows que ja estao em saida\ ficam como estao
#   -Digitar: pede as senhas mesmo com o cofre
param([string] $Pasta = (Join-Path $HOME 'PrimeMod-chaves'), [string] $Saida, [string] $Assinador, [string] $Tauri, [switch] $SoMac, [switch] $Digitar)
$ErrorActionPreference = 'Stop'
if (!$Saida) { $Saida = Join-Path $PSScriptRoot 'saida' }
if (!$Assinador) { $Assinador = Join-Path $PSScriptRoot '..\_shared\bin\ZXPSignCmd.exe' }
if (!$Tauri) { $Tauri = Join-Path $PSScriptRoot '..\..\gerenciador\app\node_modules\@tauri-apps\cli\tauri.js' }
function Stop-Aqui([string] $t) { Write-Host $t -ForegroundColor Yellow; exit 1 }
function Read-Oculto([string] $t) {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToGlobalAllocUnicode((Read-Host $t -AsSecureString))
  try { [Runtime.InteropServices.Marshal]::PtrToStringUni($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeGlobalAllocUnicode($p) }
}
$cofre = Join-Path $Pasta 'cofre.json'; $pem = Join-Path $Pasta 'primemod.pem'; $p12 = Join-Path $Pasta 'primemod-painel.p12'
if (!(Test-Path -LiteralPath "$Saida\primemod.exe") -or !(Test-Path -LiteralPath "$Saida\mods\bin\motor.dll")) { Stop-Aqui 'Falta montar: rode preparar.ps1 antes.' }
foreach ($f in $pem, $p12, $Assinador, $Tauri) { if (!(Test-Path -LiteralPath $f)) { Stop-Aqui "Nao achei $f" } }

$t = Join-Path ([IO.Path]::GetTempPath()) "primemod-assina-$PID"
[void](New-Item -ItemType Directory -Force $t)
try {
  $guardadas = $null
  if (!$Digitar -and (Test-Path -LiteralPath $cofre)) {
    Write-Host 'Confirme com o PIN ou a digital do Windows...'
    $guardadas = powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\cofre.ps1" abrir $cofre
    if ($LASTEXITCODE) { Stop-Aqui 'Sem a confirmacao, nada foi assinado. Para digitar as senhas: assinar.ps1 -Digitar' }
    $guardadas = "$guardadas" | ConvertFrom-Json
  }
  $chave = if ($guardadas) { $guardadas.chave } else { Read-Oculto 'Senha da chave' }
  Write-Host 'Conferindo...'
  $chave | node "$Saida\mods\empacotar.mjs" "$t\sem" $pem --senha-stdin | Out-Null
  if ($LASTEXITCODE) { Stop-Aqui 'Nao consegui usar a chave. Se foi a senha, rode de novo. Nada foi mudado.' }
  $cert = if ($guardadas) { $guardadas.certificado } else { Read-Oculto 'Senha do certificado' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  function Add-Assinatura([string] $painel, [string] $para) {
    & $Assinador -sign $painel "$para.zxp" $p12 $cert -tsa http://timestamp.digicert.com | Out-Null
    $r = if (Test-Path -LiteralPath "$para.zxp") { "$(& $Assinador -verify "$para.zxp")" } else { '' }
    if ($r -notmatch 'verified successfully') { Stop-Aqui 'O painel nao foi assinado. Se foi a senha, rode de novo; senao, confira a internet. Nada foi mudado.' }
    [IO.Compression.ZipFile]::ExtractToDirectory("$para.zxp", $para)
  }
  $feitos = @()
  if (!$SoMac) {
  Write-Host 'Assinando o painel...'
  Add-Assinatura "$t\sem\painel" "$t\assinado"
  $chave | node "$Saida\mods\empacotar.mjs" "$t\dentro" $pem "$t\assinado" --senha-stdin | Out-Null
  if ($LASTEXITCODE) { Stop-Aqui 'O pacote nao foi montado. Nada foi mudado.' }

  # O app ja esta compilado: aqui so nasce o instalador, com o pacote dentro.
  Write-Host 'Montando o instalador...'
  $v = (Get-Content "$PSScriptRoot\src-tauri\tauri.conf.json" -Raw | ConvertFrom-Json).version; $nome = "PrimeMod_${v}_x64-setup.exe"
  [void](New-Item -ItemType Directory -Force "$t\alvo\release"); Copy-Item -LiteralPath "$Saida\primemod.exe" "$t\alvo\release"
  [IO.File]::WriteAllText("$t\embute.json", (@{ bundle = @{ resources = @{ "$t\dentro\".Replace('\', '/') = 'pacote/' } } } | ConvertTo-Json -Depth 5))
  $env:CARGO_TARGET_DIR = "$t\alvo"; Push-Location $PSScriptRoot
  try { node $Tauri bundle --bundles nsis --config "$t\embute.json" } finally { Pop-Location; Remove-Item Env:CARGO_TARGET_DIR }
  $app = "$t\alvo\release\bundle\nsis\$nome"
  if ($LASTEXITCODE -or !(Test-Path -LiteralPath $app)) { Stop-Aqui 'O instalador nao foi montado. Nada foi mudado.' }
  $chave | node "$Saida\mods\empacotar.mjs" "$t\pacote" $pem "$t\assinado" $app --senha-stdin
  if ($LASTEXITCODE) { Stop-Aqui 'O pacote nao foi montado. Nada foi mudado.' }

  $feitos += 'pacote'
  }
  if (Test-Path -LiteralPath "$Saida\mac\com.threshold.modspremiere") {
    Write-Host 'Mac...'
    $chave | node "$Saida\mods\empacotar.mjs" --mac "$t\sem-mac" $pem "$Saida\mac" --senha-stdin | Out-Null
    if ($LASTEXITCODE) { Stop-Aqui 'O pacote do Mac nao foi montado. Nada foi mudado.' }
    Add-Assinatura "$t\sem-mac\painel" "$t\assinado-mac"
    $chave | node "$Saida\mods\empacotar.mjs" --mac "$t\pacote-mac" $pem "$Saida\mac" "$t\assinado-mac" --senha-stdin
    if ($LASTEXITCODE) { Stop-Aqui 'O pacote do Mac nao foi montado. Nada foi mudado.' }
    $feitos += 'pacote-mac'
  }
  foreach ($f in $feitos) {
    if (Test-Path -LiteralPath "$Saida\$f") { Remove-Item -LiteralPath "$Saida\$f" -Recurse -Force }
    Copy-Item -LiteralPath "$t\$f" -Destination "$Saida\$f" -Recurse
  }
  if (!$SoMac) { Copy-Item -LiteralPath $app $Saida -Force }
} finally { Remove-Item -LiteralPath $t -Recurse -Force -ErrorAction SilentlyContinue }
if (!$feitos) { Stop-Aqui "Nao ha nada do Mac em $Saida\mac." }
Write-Host "Pronto: $($feitos -join ' e ') em $Saida. Nada foi publicado." -ForegroundColor Green

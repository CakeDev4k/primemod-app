# Assina o que o preparar.ps1 montou e deixa em saida\pacote. So o dono roda: pede as duas senhas. Nao publica.
param([string] $Pasta = (Join-Path $HOME 'PrimeMod-chaves'), [string] $Saida, [string] $Assinador)
$ErrorActionPreference = 'Stop'
if (!$Saida) { $Saida = Join-Path $PSScriptRoot 'saida' }
if (!$Assinador) { $Assinador = Join-Path $PSScriptRoot '..\..\_shared\bin\ZXPSignCmd.exe' }
function Stop-Aqui([string] $t) { Write-Host $t -ForegroundColor Yellow; exit 1 }
function Read-Oculto([string] $t) {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToGlobalAllocUnicode((Read-Host $t -AsSecureString))
  try { [Runtime.InteropServices.Marshal]::PtrToStringUni($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeGlobalAllocUnicode($p) }
}
$pem = Join-Path $Pasta 'primemod.pem'; $p12 = Join-Path $Pasta 'primemod-painel.p12'
$app = @(Get-ChildItem "$Saida\PrimeMod_*_x64-setup.exe" -ErrorAction SilentlyContinue)
if ($app.Count -ne 1 -or !(Test-Path -LiteralPath "$Saida\mods\bin\motor.dll")) { Stop-Aqui 'Falta montar: rode preparar.ps1 antes.' }
foreach ($f in $pem, $p12, $Assinador) { if (!(Test-Path -LiteralPath $f)) { Stop-Aqui "Nao achei $f" } }

$t = Join-Path ([IO.Path]::GetTempPath()) "primemod-assina-$PID"
[void](New-Item -ItemType Directory -Force $t)
try {
  $chave = Read-Oculto 'Senha da chave'
  Write-Host 'Conferindo...'
  $chave | node "$Saida\mods\empacotar.mjs" "$t\sem" $pem --senha-stdin | Out-Null
  if ($LASTEXITCODE) { Stop-Aqui 'Nao consegui usar a chave. Se foi a senha, rode de novo. Nada foi mudado.' }
  $cert = Read-Oculto 'Senha do certificado'
  Write-Host 'Assinando o painel...'
  & $Assinador -sign "$t\sem\painel" "$t\painel.zxp" $p12 $cert -tsa http://timestamp.digicert.com | Out-Null
  $r = if (Test-Path -LiteralPath "$t\painel.zxp") { "$(& $Assinador -verify "$t\painel.zxp")" } else { '' }
  if ($r -notmatch 'verified successfully') { Stop-Aqui 'O painel nao foi assinado. Se foi a senha, rode de novo; senao, confira a internet. Nada foi mudado.' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::ExtractToDirectory("$t\painel.zxp", "$t\assinado")
  $chave | node "$Saida\mods\empacotar.mjs" "$t\pacote" $pem "$t\assinado" $app[0].FullName --senha-stdin
  if ($LASTEXITCODE) { Stop-Aqui 'O pacote nao foi montado. Nada foi mudado.' }
  if (Test-Path -LiteralPath "$Saida\pacote") { Remove-Item -LiteralPath "$Saida\pacote" -Recurse -Force }
  Copy-Item -LiteralPath "$t\pacote" -Destination "$Saida\pacote" -Recurse
} finally { Remove-Item -LiteralPath $t -Recurse -Force -ErrorAction SilentlyContinue }
Write-Host "Pronto: $Saida\pacote. Nada foi publicado." -ForegroundColor Green

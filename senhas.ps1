# As duas senhas do PrimeMod. So o dono digita; nada aparece na tela.
#   senhas.ps1 chave          cria a chave que assina a lista e os mods
#   senhas.ps1 certificado    cria o certificado que assina o painel, exigido pelo Premiere
#   senhas.ps1 guardar        guarda as duas neste PC, trancadas pelo PIN ou digital do Windows: o assinar.ps1 para de pedi-las (cofre.ps1)
# Nenhum dos dois primeiros passa por cima de um arquivo que ja existe.
param(
  [Parameter(Mandatory)][ValidateSet('chave', 'certificado', 'guardar')][string] $O,
  [string] $Pasta = (Join-Path $HOME 'PrimeMod-chaves'),
  [string] $Projeto,
  [string] $Assinador
)
$ErrorActionPreference = 'Stop'
# Aqui e nao no param: o PowerShell 5 ainda nao sabe a pasta do script la em cima.
if (!$Projeto) { $Projeto = Join-Path $PSScriptRoot '..\modspremiere' }
if (!$Assinador) { $Assinador = Join-Path $PSScriptRoot '..\_shared\bin\ZXPSignCmd.exe' }

function Stop-Aqui([string] $t) { Write-Host $t -ForegroundColor Yellow; exit 1 }
function Read-Oculto([string] $t) {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToGlobalAllocUnicode((Read-Host $t -AsSecureString))
  try { [Runtime.InteropServices.Marshal]::PtrToStringUni($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeGlobalAllocUnicode($p) }
}
# O assinador da Adobe recebe a senha pela linha de comando: acento, espaco e aspas chegariam diferentes.
function Read-SenhaNova {
  Write-Host 'Pelo menos 12 caracteres: letras sem acento, numeros e . _ - ! @ # + ='
  while ($true) {
    $s = Read-Oculto 'Senha nova'
    if ($s -cnotmatch '^[A-Za-z0-9._!@#+=-]{12,}$') { Write-Host 'Nao serve: curta demais ou com um caractere fora da lista.' -ForegroundColor Yellow; continue }
    if ($s -ceq (Read-Oculto 'De novo')) { return $s }
    Write-Host 'As duas ficaram diferentes. Comece de novo.' -ForegroundColor Yellow
  }
}

if ($O -eq 'guardar') {
  $pem = Join-Path $Pasta 'primemod.pem'; $p12 = Join-Path $Pasta 'primemod-painel.p12'
  foreach ($f in $pem, $p12, $Assinador) { if (!(Test-Path -LiteralPath $f)) { Stop-Aqui "Nao achei $f" } }
  # Confere as duas antes: senha errada guardada so apareceria na hora de assinar.
  $chave = Read-Oculto 'Senha da chave'
  $chave | node "$PSScriptRoot\confere-senha.mjs" $pem
  if ($LASTEXITCODE) { Stop-Aqui 'Esta senha nao abre a chave. Nada foi guardado.' }
  $cert = Read-Oculto 'Senha do certificado'
  $teste = Join-Path ([IO.Path]::GetTempPath()) "primemod-cofre-$PID"
  try {
    [void](New-Item -ItemType Directory -Force -Path "$teste\pasta"); [IO.File]::WriteAllText("$teste\pasta\a.txt", 'teste')
    & $Assinador -sign "$teste\pasta" "$teste\a.zxp" $p12 $cert | Out-Null
    $r = if (Test-Path -LiteralPath "$teste\a.zxp") { "$(& $Assinador -verify "$teste\a.zxp")" } else { '' }
    if ($r -notmatch 'verified successfully') { Stop-Aqui 'Esta senha nao abre o certificado. Nada foi guardado.' }
  } finally { Remove-Item -LiteralPath $teste -Recurse -Force -ErrorAction SilentlyContinue }
  Write-Host 'As duas estao certas. Agora confirme com o PIN ou a digital; o Windows pede mais de uma vez, so hoje.'
  @{ chave = $chave; certificado = $cert } | ConvertTo-Json -Compress | powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\cofre.ps1" guardar (Join-Path $Pasta 'cofre.json')
  if ($LASTEXITCODE) { Stop-Aqui 'As senhas nao foram guardadas.' }
  Write-Host 'Pronto. Daqui em diante, assinar pede so o PIN ou a digital.' -ForegroundColor Green
  Write-Host 'Continue com as duas senhas guardadas fora deste PC: se ele for formatado ou o PIN redefinido, voce precisa delas.'
  exit 0
}

$arquivo = Join-Path $Pasta $(if ($O -eq 'chave') { 'primemod.pem' } else { 'primemod-painel.p12' })
if (Test-Path -LiteralPath $arquivo) { Stop-Aqui "Ja existe: $arquivo. Nada foi mudado." }
if ($O -eq 'certificado' -and !(Test-Path -LiteralPath $Assinador)) { Stop-Aqui "Nao achei o ZXPSignCmd em $Assinador" }
if ($O -eq 'chave' -and !(Test-Path -LiteralPath "$Projeto\empacotar.mjs")) { Stop-Aqui "Nao achei o projeto dos mods em $Projeto" }
Write-Host $(if ($O -eq 'chave') { 'Chave do PrimeMod: prova que a lista e os mods sao seus.' } else { 'Certificado do painel: o Premiere so abre painel assinado.' }) -ForegroundColor Cyan
$senha = Read-SenhaNova
[void](New-Item -ItemType Directory -Force -Path $Pasta)

if ($O -eq 'chave') {
  $senha | node "$Projeto\empacotar.mjs" --nova-chave $arquivo --senha-stdin | Out-Null
  if ($LASTEXITCODE) { Stop-Aqui 'A chave nao foi criada.' }
  # O app confere com a mesma chave que o painel e o motor.
  Copy-Item -LiteralPath "$Projeto\chave-publica.txt" -Destination "$PSScriptRoot\chave-publica.txt"
} else {
  $teste = Join-Path ([IO.Path]::GetTempPath()) "primemod-cert-$PID"
  try {
    & $Assinador -selfSignedCert BR SP PrimeMod PrimeMod $senha $arquivo -validityDays 3650 | Out-Null
    if ($LASTEXITCODE -or !(Test-Path -LiteralPath $arquivo)) { Stop-Aqui 'O certificado nao foi criado.' }
    # Assina e confere uma pasta qualquer: melhor descobrir agora se a senha nao abre o certificado.
    [void](New-Item -ItemType Directory -Force -Path "$teste\pasta")
    [IO.File]::WriteAllText("$teste\pasta\a.txt", 'teste')
    & $Assinador -sign "$teste\pasta" "$teste\a.zxp" $arquivo $senha | Out-Null
    $r = if (Test-Path -LiteralPath "$teste\a.zxp") { "$(& $Assinador -verify "$teste\a.zxp")" } else { '' }
    if ($r -notmatch 'verified successfully') { Remove-Item -LiteralPath $arquivo; Stop-Aqui 'O certificado nao passou no teste e foi apagado. Tente de novo.' }
  } finally { Remove-Item -LiteralPath $teste -Recurse -Force -ErrorAction SilentlyContinue }
}
Write-Host "Pronto: $arquivo" -ForegroundColor Green
Write-Host 'Guarde uma copia deste arquivo e a senha fora deste PC. Nao mande a senha para ninguem, nem para a IA.'

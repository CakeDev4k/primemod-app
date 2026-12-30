# Abre o app de verdade numa pasta de mentira: da para instalar, voltar e remover sem tocar no Premiere.
# Para ver o aviso de Premiere aberto, crie um arquivo chamado premiere-aberto na pasta do ensaio.
param([string] $Projeto, [switch] $DoZero)
if (!$Projeto) { $Projeto = "$PSScriptRoot\..\modspremiere" }
$d = Join-Path $env:TEMP 'primemod-ensaio'
if ($DoZero -and (Test-Path -LiteralPath $d)) { Remove-Item -LiteralPath $d -Recurse -Force }
if (!(Test-Path -LiteralPath $d)) { node "$PSScriptRoot\ensaio.mjs" $d $Projeto; if ($LASTEXITCODE) { exit 1 } }
$env:PRIMEMOD_ENSAIO = $d
cargo run --offline --features ensaio --manifest-path "$PSScriptRoot\src-tauri\Cargo.toml"

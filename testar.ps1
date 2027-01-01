# Todos os testes: o nucleo numa pasta temporaria, e o pacote feito pelo projeto dos mods. Nao toca no Premiere.
param([string] $Projeto)
if (!$Projeto) { $Projeto = "$PSScriptRoot\..\modspremiere" }
$d = Join-Path ([IO.Path]::GetTempPath()) "primemod-teste-$PID"
try {
  node --check "$PSScriptRoot\src\app.js"; if ($LASTEXITCODE) { exit 1 }
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\testes\cofre.ps1"; if ($LASTEXITCODE) { exit 1 }
  node --test "$PSScriptRoot\testes\demo.test.mjs" "$PSScriptRoot\testes\publicar.test.mjs"; if ($LASTEXITCODE) { exit 1 }
  node "$PSScriptRoot\ensaio.mjs" $d $Projeto; if ($LASTEXITCODE) { exit 1 }
  $env:PRIMEMOD_ENSAIO = $d
  cargo test --offline --manifest-path "$PSScriptRoot\src-tauri\Cargo.toml" -- --include-ignored --skip rede
  exit $LASTEXITCODE
} finally { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue }

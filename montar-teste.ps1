# Monta um instalador de Windows inteiro para testar em qualquer PC: os mods vao dentro dele, e nao precisa de internet.
# A chave e o certificado nascem e morrem na pasta temporaria. Nao serve para distribuir, nao publica e nao mexe neste PC.
#   montar-teste.ps1 -Saida <pasta> [-Projeto <modspremiere>] [-Tauri <tauri.js>] [-Alvo <pasta do cargo>] [-Chave <arquivo temporario>] [-SemZxp]
param([Parameter(Mandatory)][string] $Saida, [string] $Projeto, [string] $Tauri, [string] $Alvo, [string] $Chave, [switch] $SemZxp)
$ErrorActionPreference = 'Stop'
if (!$Projeto) { $Projeto = Join-Path $PSScriptRoot '..\modspremiere' }
if (!$Tauri) { $Tauri = Join-Path $PSScriptRoot '..\..\gerenciador\app\node_modules\@tauri-apps\cli\tauri.js' }
if (!$Alvo) { $Alvo = Join-Path $PSScriptRoot 'src-tauri\target' }
function Test-Saida([string] $o) { if ($LASTEXITCODE) { throw "$o falhou" } }
$t = Join-Path ([IO.Path]::GetTempPath()) "primemod-monta-$PID"
[void](New-Item -ItemType Directory -Force $t, $Saida)
try {
  $o = @("$t\feito", $Projeto); if (!$SemZxp) { $o += '--zxp', (Join-Path $PSScriptRoot '..\_shared\bin\ZXPSignCmd.exe') }; if ($Chave) { $o += '--chave', $Chave }
  node "$PSScriptRoot\ensaio.mjs" @o; Test-Saida 'ensaio.mjs'
  # O app leva a chave publica dentro dele: monta de uma copia, com a do teste.
  [void](New-Item -ItemType Directory "$t\app")
  foreach ($f in 'src', 'LICENCA') { Copy-Item -LiteralPath "$PSScriptRoot\$f" "$t\app" -Recurse }
  [void](New-Item -ItemType Directory "$t\app\src-tauri")
  Get-ChildItem -LiteralPath "$PSScriptRoot\src-tauri" | Where-Object Name -notin 'target', 'gen' | Copy-Item -Destination "$t\app\src-tauri" -Recurse
  Copy-Item "$t\feito\chave.txt" "$t\app\chave-publica.txt"
  [IO.File]::WriteAllText("$t\embute.json", (@{ bundle = @{ resources = @{ "$t\feito\pacote\".Replace('\', '/') = 'pacote/' } } } | ConvertTo-Json -Depth 5))
  $env:CARGO_TARGET_DIR = $Alvo
  $env:CARGO_ENCODED_RUSTFLAGS = @("--remap-path-prefix=$HOME=.", "--remap-path-prefix=$t=.", '-Ctarget-feature=+crt-static', '-Clink-arg=/PDBALTPATH:%_PDB%') -join [char]0x1F
  Push-Location "$t\app"
  try { node $Tauri build --bundles nsis --config "$t\embute.json" -- --locked; Test-Saida 'tauri build' } finally { Pop-Location; Remove-Item Env:CARGO_ENCODED_RUSTFLAGS, Env:CARGO_TARGET_DIR }
  $v = (Get-Content "$PSScriptRoot\src-tauri\tauri.conf.json" -Raw | ConvertFrom-Json).version
  node "$PSScriptRoot\depende.mjs" "$Alvo\release\primemod.exe"; Test-Saida 'depende.mjs'
  Copy-Item "$Alvo\release\bundle\nsis\PrimeMod_${v}_x64-setup.exe" $Saida -Force
  if (Test-Path -LiteralPath "$Saida\pacote") { Remove-Item -LiteralPath "$Saida\pacote" -Recurse -Force }
  Copy-Item -LiteralPath "$t\feito\pacote" "$Saida\pacote" -Recurse
  # O .exe daqui so aceita a chave do teste: nao fica onde a prova.ps1 procura o de verdade.
  Remove-Item -LiteralPath "$Alvo\release\primemod.exe" -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath "$Alvo\release\pacote" -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host "Pronto: $Saida\PrimeMod_${v}_x64-setup.exe"
} finally { Remove-Item -LiteralPath $t -Recurse -Force -ErrorAction SilentlyContinue }

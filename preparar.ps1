# Monta tudo o que vai ser assinado, em saida\. Nao pede senha, nao assina e nao publica.
# Sai sempre do ultimo commit dos dois projetos: o que nao foi registrado fica de fora.
# O instalador so nasce no assinar.ps1, porque leva dentro dele o pacote ja assinado.
#   -EfeitosMac <pasta>: os efeitos do Mac, feitos no GitHub Actions (PuppetPrime-*-mac.zip, TextMotion-*-mac.zip e os .marca). Sem ela, o do Mac sai sem eles.
param([string] $Projeto, [string] $Tauri, [string] $EfeitosMac)
$ErrorActionPreference = 'Stop'
if (!$Projeto) { $Projeto = Join-Path $PSScriptRoot '..\modspremiere' }
if (!$Tauri) { $Tauri = Join-Path $PSScriptRoot '..\..\gerenciador\app\node_modules\@tauri-apps\cli\tauri.js' }
function Test-Saida([string] $o) { if ($LASTEXITCODE) { throw "$o falhou" } }
$saida = Join-Path $PSScriptRoot 'saida'
if (git -C $PSScriptRoot status --porcelain) { throw 'Registre as mudancas do app antes: o instalador precisa sair de um commit' }
if (Test-Path -LiteralPath $saida) { Remove-Item -LiteralPath $saida -Recurse -Force }
[void](New-Item -ItemType Directory $saida)

git clone -q --local --no-hardlinks $Projeto "$saida\mods"; Test-Saida 'git clone'
if ((Get-Content "$saida\mods\chave-publica.txt" -Raw).Trim() -ne (Get-Content "$PSScriptRoot\chave-publica.txt" -Raw).Trim()) { throw 'O app e os mods estao com chaves diferentes' }

# O caminho desta maquina iria dentro do .exe, nas mensagens de erro do Rust. E o Visual C++ vai embutido (crt-static):
# sem isso o app nem abre num Windows que nunca teve o VCRUNTIME140.dll.
$env:CARGO_ENCODED_RUSTFLAGS = @("--remap-path-prefix=$HOME=.", '-Ctarget-feature=+crt-static', '-Clink-arg=/PDBALTPATH:%_PDB%') -join [char]0x1F
Push-Location $PSScriptRoot
try { node $Tauri build --no-bundle -- --offline; Test-Saida 'tauri build' } finally { Pop-Location; Remove-Item Env:CARGO_ENCODED_RUSTFLAGS }
$rel = "$PSScriptRoot\src-tauri\target\release"
Copy-Item "$rel\primemod.exe" $saida

& "$saida\mods\build.ps1"; Test-Saida 'build.ps1'
Remove-Item -LiteralPath "$saida\mods\nativo\target" -Recurse -Force
# Os efeitos de video que vao junto com os mods. Precisa dos SDKs da Adobe neste PC.
Get-ChildItem "$saida\mods\efeitos\*\montar.ps1" | ForEach-Object { & $_.FullName -Alvo aex }

$chave = (Get-Content "$PSScriptRoot\chave-publica.txt" -Raw).Trim()
$feitos = @("$saida\primemod.exe", "$saida\mods\bin\motor.dll", "$saida\mods\bin\carregar.exe") + (Get-ChildItem "$saida\mods\bin\mods\*.dll", "$saida\mods\bin\efeito\*.aex" -ErrorAction SilentlyContinue).FullName
node "$PSScriptRoot\depende.mjs" @feitos; Test-Saida 'depende.mjs'
foreach ($f in $feitos) {
  $b = [IO.File]::ReadAllBytes($f)
  foreach ($c in [Text.Encoding]::Latin1, [Text.Encoding]::Unicode) { if ($c.GetString($b).IndexOf("Users\$env:USERNAME", [StringComparison]::OrdinalIgnoreCase) -ge 0) { throw "$f leva o caminho desta maquina" } }
  if ($f -match 'primemod\.exe|motor\.dll' -and !([Text.Encoding]::Latin1.GetString($b).Contains($chave))) { throw "$f nao tem a chave publica" }
}
$m = @{ Saida = "$saida\mac" }; if ($EfeitosMac) { $m.Efeitos = $EfeitosMac }
& "$saida\mods\montar-mac.ps1" @m; Test-Saida 'montar-mac.ps1'
Write-Host "Pronto em $saida. Agora: assinar.ps1"

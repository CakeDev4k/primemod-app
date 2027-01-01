# Roda como o usuario de teste, chamado pelo windows.ps1.
param([string] $Fase)
$onde = "$env:LOCALAPPDATA\PrimeMod"; $s = "$env:TEMP\s.json"; $r = @{ casa = $env:USERPROFILE; roaming = $env:APPDATA; local = $env:LOCALAPPDATA }
try {
  if ($Fase -eq 'instalar') { $p = Start-Process "$PSScriptRoot\setup.exe" '/S' -PassThru -Wait; $r.instalador = $p.ExitCode }
  if ($Fase -eq 'remover') { $p = Start-Process "$onde\uninstall.exe" '/S' -PassThru -Wait; foreach ($i in 1..60) { Start-Sleep -Milliseconds 500; if (!(Test-Path "$onde\primemod.exe")) { break } }; Start-Sleep 2 }
  else {
    $p = Start-Process "$onde\primemod.exe" '--sem-janela', 'instalar' -PassThru -Wait -RedirectStandardOutput $s
    $r.codigo = $p.ExitCode; $r.erro = ([IO.File]::ReadAllText($s) | ConvertFrom-Json).erro
  }
  $r.app = Test-Path "$onde\primemod.exe"
} catch { $r.erro = "$_" }
[IO.File]::WriteAllText("$PSScriptRoot\$Fase.json", ($r | ConvertTo-Json))

# O cofre sem o Windows Hello: uma assinatura de mentira no lugar da dele. Roda no PowerShell 5, como o de verdade.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\..\cofre.ps1"
function Sei([string] $nome, [bool] $v) { if (!$v) { Write-Host "FALHOU: $nome"; exit 1 } }
function Recusa([scriptblock] $f) { try { [void](& $f); $false } catch { $true } }
$a = [byte[]](1..256 | ForEach-Object { $_ % 251 }); $b = [byte[]]$a.Clone(); $b[200] = $b[200] -bxor 1
$t = '{"chave":"senha.De-teste_1!@#+=","certificado":"outra-Senha99"}'
$c = Protect-Segredo $a $t
Sei 'abre com a mesma assinatura' ((Unprotect-Segredo $a $c) -ceq $t)
Sei 'outra assinatura nao abre' (Recusa { Unprotect-Segredo $b $c })
Sei 'nao repete' ([Convert]::ToBase64String($c) -ne [Convert]::ToBase64String((Protect-Segredo $a $t)))
# Mexido por dentro, com a DPAPI refeita por quem ja usa este PC: o lacre ainda recusa. E so com a DPAPI a senha nao aparece.
$d = [Security.Cryptography.ProtectedData]::Unprotect($c, $null, 'CurrentUser')
Sei 'a senha nao aparece' (![Text.Encoding]::UTF8.GetString($d).Contains('teste'))
$d[60] = $d[60] -bxor 1
$mexido = [Security.Cryptography.ProtectedData]::Protect($d, $null, 'CurrentUser')
Sei 'mexido nao abre' (Recusa { Unprotect-Segredo $a $mexido })
Initialize-Hello
Sei 'o Windows Hello responde' ([Hello]::Existe() -is [bool])
# Os dados vao ao Windows e voltam: foi aqui que a primeira versao falhou, na mao do dono.
Sei 'dados vao e voltam' ([Text.Encoding]::UTF8.GetString([Hello]::IdaEVolta([byte[]](1, 2, 250))) -ceq 'AQL6')
# Uma credencial que nao existe: passa por todo o caminho ate a resposta do Windows, sem abrir janela.
Sei 'sem credencial, recusa' $(try { [Hello]::Abre('PrimeMod-nao-existe'); $false } catch { "$($_.Exception.GetBaseException().Message)" -match 'NotFound' })
Write-Host 'cofre: ok'

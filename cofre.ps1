# As duas senhas do PrimeMod, guardadas neste PC e abertas so com o PIN ou a digital do Windows (Windows Hello).
# Quem usa: senhas.ps1 guardar e assinar.ps1. Roda no PowerShell 5, que e o que fala com o Windows Hello sem instalar nada.
#   cofre.ps1 guardar <arquivo>   le o segredo da entrada e grava; pede a confirmacao duas vezes: uma para trancar, outra para provar que abre
#   cofre.ps1 abrir <arquivo>     devolve o segredo na saida, depois da confirmacao
#
# A confirmacao nao e so uma pergunta: a chave que abre o arquivo sai da assinatura que o Windows Hello faz de um numero sorteado. Sem ela nao
# ha o que decifrar, nem para outro programa deste usuario. Por cima vai a DPAPI: o arquivo copiado para outro PC nao serve.
# Redefiniu o PIN ou formatou o PC? O cofre nao abre mais: rode senhas.ps1 guardar de novo, com as senhas.
param([ValidateSet('guardar', 'abrir', 'funcoes')][string] $O = 'funcoes', [string] $Arquivo)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$NOME = 'PrimeMod'

function Get-Chaves([byte[]] $assinatura) {
  $h = [Security.Cryptography.SHA512]::Create(); try { $k = $h.ComputeHash($assinatura) } finally { $h.Dispose() }
  return @{ cifra = [byte[]]$k[0..31]; lacre = [byte[]]$k[32..63] }
}
function Get-Lacre([byte[]] $k, [byte[]] $b) {
  $h = New-Object Security.Cryptography.HMACSHA256 (, $k)
  try { return [Convert]::ToBase64String($h.ComputeHash($b)) } finally { $h.Dispose() }
}
function Protect-Segredo([byte[]] $assinatura, [string] $texto) {
  $k = Get-Chaves $assinatura; $a = [Security.Cryptography.Aes]::Create()
  try {
    $a.Key = $k.cifra; $c = [Text.Encoding]::UTF8.GetBytes($texto)
    $b = [byte[]]($a.IV + $a.CreateEncryptor().TransformFinalBlock($c, 0, $c.Length))
  } finally { $a.Dispose() }
  return , [Security.Cryptography.ProtectedData]::Protect([byte[]]([Convert]::FromBase64String((Get-Lacre $k.lacre $b)) + $b), $null, 'CurrentUser')
}
function Unprotect-Segredo([byte[]] $assinatura, [byte[]] $cofre) {
  $k = Get-Chaves $assinatura; $t = [Security.Cryptography.ProtectedData]::Unprotect($cofre, $null, 'CurrentUser')
  $b = [byte[]]$t[32..($t.Length - 1)]
  if ((Get-Lacre $k.lacre $b) -cne [Convert]::ToBase64String([byte[]]$t[0..31])) { throw 'O cofre nao abre com esta confirmacao. Rode senhas.ps1 guardar de novo' }
  $a = [Security.Cryptography.Aes]::Create()
  try {
    $a.Key = $k.cifra; $a.IV = [byte[]]$b[0..15]
    return [Text.Encoding]::UTF8.GetString($a.CreateDecryptor().TransformFinalBlock($b, 16, $b.Length - 16))
  } finally { $a.Dispose() }
}

# Em C#, e nao direto daqui: o PowerShell recebe os dados do Windows como um objeto sem tipo e nao consegue devolve-los.
function Initialize-Hello {
  $net = [Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory(); $meta = "$env:SystemRoot\System32\WinMetadata"
  # Pelas opcoes do compilador: o Add-Type tentaria carregar os .winmd, que so servem para compilar.
  $c = New-Object CodeDom.Compiler.CompilerParameters; $c.GenerateInMemory = $true
  $c.CompilerOptions = (@("$meta\Windows.Security.winmd", "$meta\Windows.Foundation.winmd", "$meta\Windows.Storage.winmd") +
    ('System.Runtime', 'System.Runtime.InteropServices.WindowsRuntime' | ForEach-Object { "$net$_.dll" }) |
    ForEach-Object { "/r:`"$_`"" }) -join ' '
  Add-Type -CompilerParameters $c -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Threading;
using Windows.Foundation;
using Windows.Security.Credentials;
using Windows.Security.Cryptography;
using Windows.Storage.Streams;
public static class Hello {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  static KeyCredential credencial;
  static T Espera<T>(IAsyncOperation<T> op) {
    bool veio = false;
    for (int i = 0; op.Status == AsyncStatus.Started; i++) {
      Thread.Sleep(200);
      if (i > 600) throw new Exception("Ninguem confirmou em 2 minutos");
      // A janela do Windows abre atras das outras quando quem pede nao tem janela: sem isto, o dono nao a veria.
      if (!veio) { IntPtr h = FindWindow("Credential Dialog Xaml Host", null); if (h != IntPtr.Zero) veio = SetForegroundWindow(h); }
    }
    return op.GetResults();
  }
  static IBuffer Vai(byte[] b) { return CryptographicBuffer.CreateFromByteArray(b); }
  static byte[] Vem(IBuffer b) { byte[] r; CryptographicBuffer.CopyToByteArray(b, out r); return r; }
  static void Confere(KeyCredentialStatus s) { if (s != KeyCredentialStatus.Success) throw new Exception("O Windows nao confirmou (" + s + "). Nada foi feito"); }
  public static bool Existe() { return Espera(KeyCredentialManager.IsSupportedAsync()); }
  public static void Cria(string nome) { var r = Espera(KeyCredentialManager.RequestCreateAsync(nome, KeyCredentialCreationOption.ReplaceExisting)); Confere(r.Status); credencial = r.Credential; }
  public static void Abre(string nome) { var r = Espera(KeyCredentialManager.OpenAsync(nome)); Confere(r.Status); credencial = r.Credential; }
  public static byte[] IdaEVolta(byte[] b) { return Vem(CryptographicBuffer.ConvertStringToBinary(CryptographicBuffer.EncodeToBase64String(Vai(b)), BinaryStringEncoding.Utf8)); }
  public static byte[] Assina(byte[] b) { var r = Espera(credencial.RequestSignAsync(Vai(b))); Confere(r.Status); return Vem(r.Result); }
}
'@
}

if ($O -eq 'funcoes') { return }
try {
  Initialize-Hello
  if ($O -eq 'guardar') {
    $texto = [Console]::In.ReadToEnd().Trim([char]0xFEFF, "`r", "`n"); if (!$texto) { throw 'Nao veio nada para guardar' }
    [Hello]::Cria($NOME)
    $s = New-Object byte[] 32; $g = [Security.Cryptography.RandomNumberGenerator]::Create(); $g.GetBytes($s); $g.Dispose()
    $b = Protect-Segredo ([Hello]::Assina($s)) $texto
    if ((Unprotect-Segredo ([Hello]::Assina($s)) $b) -cne $texto) { throw 'O cofre nao abriu de volta. Nada foi guardado' }
    [IO.File]::WriteAllText($Arquivo, (@{ sorteado = [Convert]::ToBase64String($s); cofre = [Convert]::ToBase64String($b) } | ConvertTo-Json))
  } else {
    $c = [IO.File]::ReadAllText($Arquivo) | ConvertFrom-Json
    [Hello]::Abre($NOME)
    $a = [Hello]::Assina([Convert]::FromBase64String($c.sorteado))
    [Console]::Out.Write((Unprotect-Segredo $a ([Convert]::FromBase64String($c.cofre))))
  }
} catch { [Console]::Error.WriteLine($_.Exception.GetBaseException().Message); exit 1 }

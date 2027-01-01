//! O que o app precisa saber do Premiere: se está aberto, que versões há, e se o gravador do Parenting entrou.
//! O que é de um sistema só fica em `so`, um para cada; o resto do app não sabe em qual está.
use std::path::{Path, PathBuf};

/// O gravador só existe do 25.6 em diante: é quando o Premiere passou a aceitar o plugin que ele é.
pub const GRAVADOR_DE: [u32; 2] = [25, 6];
const GRAVADOR: &str = "com.threshold.mods.gravador";

pub use so::*;

/// A lista de plugins que o Premiere mantém: diz se o gravador está lá e ligado.
fn gravador_na_lista(b: &[u8]) -> bool {
    serde_json::from_slice::<serde_json::Value>(b).ok()
        .and_then(|j| Some(j.get("plugins")?.as_array()?.iter().any(|p| p["pluginId"] == GRAVADOR && p["status"] == "enabled"))).unwrap_or(false)
}
/// "sim", "nao", "sem-cc" (sem o Creative Cloud não há como instalar o plugin da Adobe) ou "antigo" (nenhum Premiere daqui o aceita).
pub fn gravador(versoes: &[[u32; 3]]) -> &'static str {
    if lista_de_plugins().and_then(|f| std::fs::read(f).ok()).is_some_and(|b| gravador_na_lista(&b)) { return "sim"; }
    // Sem achar Premiere nenhum não dá para dizer que é antigo.
    if !versoes.is_empty() && !versoes.iter().any(|v| v[..2] >= GRAVADOR_DE[..]) { return "antigo"; }
    if tem_instalador_da_adobe() { "nao" } else { "sem-cc" }
}

#[cfg(windows)]
mod so {
    use super::*;
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::Storage::FileSystem::*;
    use windows_sys::Win32::System::Diagnostics::ToolHelp::*;

    const NOMES: [&str; 2] = ["Adobe Premiere Pro.exe", "Adobe Premiere Pro (Beta).exe"];
    pub fn w(s: &str) -> Vec<u16> { s.encode_utf16().chain([0]).collect() }

    #[cfg_attr(feature = "ensaio", allow(dead_code))]
    pub fn aberto() -> bool {
        unsafe {
            let s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            // Sem saber, o seguro é não mexer.
            if s == INVALID_HANDLE_VALUE { return true; }
            let mut e: PROCESSENTRY32W = std::mem::zeroed();
            e.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
            let (mut tem, mut achou) = (Process32FirstW(s, &mut e), false);
            while tem != 0 && !achou {
                let n = e.szExeFile.iter().position(|c| *c == 0).unwrap_or(0);
                let n = String::from_utf16_lossy(&e.szExeFile[..n]);
                achou = NOMES.iter().any(|x| x.eq_ignore_ascii_case(&n));
                tem = Process32NextW(s, &mut e);
            }
            CloseHandle(s);
            achou
        }
    }

    fn versao_de(exe: &Path) -> Option<[u32; 3]> {
        let f = w(&exe.to_string_lossy());
        unsafe {
            let n = GetFileVersionInfoSizeW(f.as_ptr(), std::ptr::null_mut());
            if n == 0 { return None; }
            let mut b = vec![0u64; n as usize / 8 + 1];
            if GetFileVersionInfoW(f.as_ptr(), 0, n, b.as_mut_ptr() as _) == 0 { return None; }
            let (mut p, mut t) = (std::ptr::null_mut(), 0);
            if VerQueryValueW(b.as_ptr() as _, w("\\").as_ptr(), &mut p, &mut t) == 0 || (t as usize) < std::mem::size_of::<VS_FIXEDFILEINFO>() { return None; }
            let i = &*(p as *const VS_FIXEDFILEINFO);
            Some([i.dwFileVersionMS >> 16, i.dwFileVersionMS & 0xffff, i.dwFileVersionLS >> 16])
        }
    }

    /// Onde os Premieres estão: o lugar de sempre, e o que cada um anotou no registro. Quem instala em outro disco só aparece ali.
    fn pastas() -> Vec<PathBuf> {
        let mut v: Vec<PathBuf> = std::env::var_os("ProgramFiles").and_then(|p| std::fs::read_dir(PathBuf::from(p).join("Adobe")).ok()).into_iter().flatten().flatten().map(|d| d.path()).collect();
        if let Ok(k) = winreg::RegKey::predef(winreg::enums::HKEY_LOCAL_MACHINE).open_subkey("SOFTWARE\\Adobe\\Premiere Pro") {
            // <pasta do Premiere>\Plug-ins\Common
            v.extend(k.enum_keys().flatten().filter_map(|n| k.open_subkey(n).ok()?.get_value::<String, _>("PluginInstallPath").ok()).filter_map(|p| Some(Path::new(&p).parent()?.parent()?.to_path_buf())));
        }
        v
    }
    /// Todas as versões instaladas, da mais velha para a mais nova. Nenhuma = não dá para dizer.
    pub fn versoes() -> Vec<[u32; 3]> {
        let mut v: Vec<_> = pastas().iter().flat_map(|d| NOMES.map(|n| d.join(n))).filter(|f| f.is_file()).filter_map(|f| versao_de(&f)).collect();
        v.sort(); v.dedup();
        v
    }

    pub(super) fn lista_de_plugins() -> Option<PathBuf> { std::env::var_os("APPDATA").map(|a| PathBuf::from(a).join("Adobe\\UXP\\PluginsInfo\\v1\\premierepro.json")) }
    pub(super) fn tem_instalador_da_adobe() -> bool {
        let comum = std::env::var_os("CommonProgramW6432").or_else(|| std::env::var_os("CommonProgramFiles")).unwrap_or_default();
        PathBuf::from(comum).join("Adobe\\Adobe Desktop Common\\RemoteComponents\\UPI\\UnifiedPluginInstallerAgent\\UnifiedPluginInstallerAgent.exe").is_file()
    }
}

#[cfg(target_os = "macos")]
mod so {
    use super::*;
    const UPIA: &str = "/Library/Application Support/Adobe/Adobe Desktop Common/RemoteComponents/UPI/UnifiedPluginInstallerAgent/UnifiedPluginInstallerAgent.app/Contents/MacOS/UnifiedPluginInstallerAgent";
    const CC: [&str; 2] = ["/Applications/Utilities/Adobe Creative Cloud/ACC/Creative Cloud.app", "/Applications/Adobe Creative Cloud/Adobe Creative Cloud.app"];

    #[cfg_attr(feature = "ensaio", allow(dead_code))]
    pub fn aberto() -> bool {
        // Sem saber, o seguro é não mexer.
        std::process::Command::new("/bin/ps").args(["-axo", "comm="]).output().map_or(true, |s| String::from_utf8_lossy(&s.stdout).lines().any(|l| e_premiere(l.trim())))
    }
    pub fn versoes() -> Vec<[u32; 3]> {
        let mut v: Vec<_> = apps(Path::new("/Applications")).iter().filter_map(|a| versao_do_plist(&plist(a)?)).collect();
        v.sort(); v.dedup();
        v
    }
    /// O texto do Info.plist, mesmo quando ele está na forma binária.
    fn plist(app: &Path) -> Option<String> {
        let s = std::process::Command::new("/usr/bin/plutil").args(["-convert", "xml1", "-o", "-"]).arg(app.join("Contents/Info.plist")).output().ok()?;
        s.status.success().then(|| String::from_utf8_lossy(&s.stdout).into_owned())
    }
    pub(super) fn lista_de_plugins() -> Option<PathBuf> { std::env::var_os("HOME").map(|a| PathBuf::from(a).join("Library/Application Support/Adobe/UXP/PluginsInfo/v1/premierepro.json")) }
    pub fn instalador_da_adobe() -> Option<&'static Path> { Some(Path::new(UPIA)).filter(|p| p.is_file()) }
    pub(super) fn tem_instalador_da_adobe() -> bool { instalador_da_adobe().is_some() || CC.iter().any(|c| Path::new(c).exists()) }
}

/// No Mac o Premiere é "Adobe Premiere Pro 2024.app", ou "Adobe Premiere 2026.app". O Elements e o Rush são outros programas.
#[cfg(any(target_os = "macos", test))]
fn nome_de_premiere(n: &str) -> bool { n.strip_prefix("Adobe Premiere").is_some_and(|r| !r.trim_start().starts_with("Elements") && !r.trim_start().starts_with("Rush")) }
/// O caminho de um programa em execução é o do próprio Premiere, e não o de um ajudante dentro dele.
#[cfg(any(target_os = "macos", test))]
fn e_premiere(c: &str) -> bool { c.rsplit_once(".app/Contents/MacOS/").is_some_and(|(_, n)| nome_de_premiere(n)) }
#[cfg(any(target_os = "macos", test))]
fn apps(em: &Path) -> Vec<PathBuf> {
    let dentro = |d: &Path| -> Vec<PathBuf> { std::fs::read_dir(d).into_iter().flatten().flatten().map(|f| f.path()).filter(|p| p.file_name().is_some_and(|n| nome_de_premiere(&n.to_string_lossy()))).collect() };
    dentro(em).into_iter().flat_map(|p| if p.extension().is_some_and(|x| x == "app") { vec![p] } else { dentro(&p) }).filter(|p| p.extension().is_some_and(|x| x == "app")).collect()
}
#[cfg(any(target_os = "macos", test))]
fn versao_do_plist(t: &str) -> Option<[u32; 3]> {
    let v = t.split_once("<key>CFBundleShortVersionString</key>")?.1.split_once("<string>")?.1.split_once("</string>")?.0;
    let mut p = v.split('.').map(|n| n.trim().parse().unwrap_or(0));
    Some([p.next()?, p.next().unwrap_or(0), p.next().unwrap_or(0)]).filter(|v| v[0] > 0)
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn premiere_do_mac_pelo_nome_e_pelo_plist() {
        for c in ["/Applications/Adobe Premiere Pro 2020/Adobe Premiere Pro 2020.app/Contents/MacOS/Adobe Premiere Pro 2020", "/Applications/Adobe Premiere 2027/Adobe Premiere 2027.app/Contents/MacOS/Adobe Premiere 2027", "/Applications/Adobe Premiere Pro (Beta)/Adobe Premiere Pro (Beta).app/Contents/MacOS/Adobe Premiere Pro (Beta)"] { assert!(e_premiere(c), "{c}"); }
        for c in ["", "/usr/bin/ps", "/Applications/Adobe Premiere Elements 2026/Adobe Premiere Elements.app/Contents/MacOS/Adobe Premiere Elements", "/Applications/Adobe Premiere Rush/Adobe Premiere Rush.app/Contents/MacOS/Adobe Premiere Rush",
            "/Applications/Adobe Premiere Pro 2020/Adobe Premiere Pro 2020.app/Contents/Frameworks/CEPHtmlEngine.app/Contents/MacOS/CEPHtmlEngine"] { assert!(!e_premiere(c), "{c}"); }
        let t = tempfile::tempdir().unwrap();
        for d in ["Adobe Premiere Pro 2020/Adobe Premiere Pro 2020.app", "Adobe Premiere Pro 2020/Uninstall", "Adobe Premiere Elements/Adobe Premiere Elements.app", "Safari.app"] { std::fs::create_dir_all(t.path().join(d)).unwrap(); }
        assert_eq!(apps(t.path()), [t.path().join("Adobe Premiere Pro 2020").join("Adobe Premiere Pro 2020.app")]);
        assert_eq!(versao_do_plist("<dict><key>CFBundleShortVersionString</key>\n\t<string>14.9.0</string></dict>"), Some([14, 9, 0]));
        assert_eq!((versao_do_plist("<key>CFBundleShortVersionString</key><string>27.0</string>"), versao_do_plist("<dict/>")), (Some([27, 0, 0]), None));
    }
    #[test]
    fn gravador_na_lista_do_premiere() {
        assert!(gravador_na_lista(br#"{"plugins":[{"pluginId":"outro","status":"enabled"},{"pluginId":"com.threshold.mods.gravador","status":"enabled"}]}"#));
        for t in [&b""[..], b"{}", br#"{"plugins":[{"pluginId":"com.threshold.mods.gravador","status":"disabled"}]}"#] { assert!(!gravador_na_lista(t)); }
    }
}

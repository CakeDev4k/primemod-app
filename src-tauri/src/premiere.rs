//! O que o app precisa saber do Premiere: se está aberto, que versão é, e se o gravador do Parenting entrou.
use std::path::{Path, PathBuf};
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

/// O Premiere mais novo instalado no lugar de sempre. Nenhum = não dá para dizer.
pub fn versao() -> Option<[u32; 3]> {
    let base = PathBuf::from(std::env::var_os("ProgramFiles")?).join("Adobe");
    std::fs::read_dir(base).ok()?.flatten().flat_map(|d| NOMES.map(|n| d.path().join(n))).filter(|f| f.is_file()).filter_map(|f| versao_de(&f)).max()
}

/// "sim", "nao" ou "sem-cc": sem o Creative Cloud não há como instalar o plugin da Adobe.
pub fn gravador() -> &'static str {
    let lista = std::env::var_os("APPDATA").map(|a| PathBuf::from(a).join("Adobe\\UXP\\PluginsInfo\\v1\\premierepro.json"));
    let posto = lista.and_then(|f| std::fs::read(f).ok()).and_then(|b| serde_json::from_slice::<serde_json::Value>(&b).ok())
        .and_then(|j| Some(j.get("plugins")?.as_array()?.iter().any(|p| p["pluginId"] == "com.threshold.mods.gravador" && p["status"] == "enabled"))).unwrap_or(false);
    if posto { return "sim"; }
    let comum = std::env::var_os("CommonProgramW6432").or_else(|| std::env::var_os("CommonProgramFiles")).unwrap_or_default();
    if PathBuf::from(comum).join("Adobe\\Adobe Desktop Common\\RemoteComponents\\UPI\\UnifiedPluginInstallerAgent\\UnifiedPluginInstallerAgent.exe").is_file() { "nao" } else { "sem-cc" }
}

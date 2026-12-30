//! A janela só pede; disco, rede e conferência ficam aqui.
mod assinatura;
mod lista;
mod nucleo;
mod origem;
mod premiere;
mod troca;

use nucleo::{Estado, Nucleo, PAINEL};
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{Emitter, Manager, State};

/// Onde ficam as versões publicadas. Vazio enquanto o projeto não tem casa.
#[cfg(not(feature = "ensaio"))]
const ORIGEM: &str = "";
/// `primemod.exe --de <pasta>`: instala de uma pasta, sem internet. A assinatura é conferida do mesmo jeito.
#[cfg(not(feature = "ensaio"))]
fn onde() -> String {
    let a: Vec<String> = std::env::args().collect();
    a.iter().position(|x| x == "--de").and_then(|i| a.get(i + 1)).cloned().unwrap_or_else(|| ORIGEM.into())
}
type N<'a> = State<'a, Arc<Nucleo>>;

#[cfg(not(feature = "ensaio"))]
fn nucleo() -> Nucleo {
    let pasta = |v: &str| PathBuf::from(std::env::var_os(v).unwrap_or_default());
    Nucleo {
        cep: pasta("APPDATA").join("Adobe\\CEP\\extensions"), local: pasta("LOCALAPPDATA").join("ThresholdMods"), remoto: pasta("APPDATA").join("ThresholdMods"),
        chave: include_str!("../../chave-publica.txt").trim().into(), origem: origem::Origem::de(&onde()), aberto: premiere::aberto, premiere: premiere::versao(),
    }
}
#[cfg(feature = "ensaio")]
fn nucleo() -> Nucleo {
    fn raiz() -> PathBuf { std::env::var_os("PRIMEMOD_ENSAIO").expect("abra pelo ensaio.ps1").into() }
    let r = raiz();
    Nucleo {
        cep: r.join("cep"), local: r.join("local"), remoto: r.join("remoto"), chave: std::fs::read_to_string(r.join("chave.txt")).unwrap().trim().into(),
        origem: origem::Origem::de(&r.join("pacote").to_string_lossy()), aberto: || raiz().join("premiere-aberto").exists(), premiere: premiere::versao(),
    }
}

async fn fora<T: Send + 'static>(n: &N<'_>, f: impl FnOnce(&Nucleo) -> Result<T, String> + Send + 'static) -> Result<T, String> {
    let n = n.inner().clone();
    tauri::async_runtime::spawn_blocking(move || f(&n)).await.map_err(|_| "O app se perdeu nesta tarefa. Feche e abra de novo".to_string())?
}

#[tauri::command]
async fn estado(n: N<'_>, buscar: bool) -> Result<Estado, String> { fora(&n, move |n| { let (l, r) = n.lista(buscar); Ok(n.estado(l.as_ref(), r)) }).await }
#[tauri::command]
async fn instalar(n: N<'_>, janela: tauri::Window, ids: Vec<String>, painel: bool) -> Result<(), String> {
    fora(&n, move |n| n.instalar(&ids, painel, &|feito, total| { let _ = janela.emit("andamento", (feito, total)); })).await
}
#[tauri::command]
async fn voltar(n: N<'_>, id: Option<String>) -> Result<(), String> { fora(&n, move |n| n.voltar(id.as_deref())).await }
#[tauri::command]
async fn remover(n: N<'_>, id: String) -> Result<(), String> { fora(&n, move |n| n.remover(&id)).await }
#[tauri::command]
async fn remover_tudo(n: N<'_>, escolhas: bool) -> Result<(), String> {
    fora(&n, move |n| {
        n.remover_tudo()?;
        if escolhas && !cfg!(feature = "ensaio") { let _ = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).delete_subkey_all("Software\\ThresholdMods"); }
        Ok(())
    }).await
}
#[tauri::command]
async fn gravador() -> &'static str { premiere::gravador() }
/// O plugin que grava o Parenting entra pelo instalador da própria Adobe; o script vem dentro do painel.
#[tauri::command]
async fn por_gravador(n: N<'_>, tirar: bool) -> Result<String, String> {
    fora(&n, move |n| {
        if cfg!(feature = "ensaio") { return Err("No ensaio o gravador não é instalado".into()); }
        if (n.aberto)() { return Err("Feche o Premiere e tente de novo. Nada foi mudado".into()); }
        let s = n.cep.join(PAINEL).join("instalar-gravador.ps1");
        if !s.is_file() { return Err("Instale o painel antes".into()); }
        use std::os::windows::process::CommandExt;
        let ps = PathBuf::from(std::env::var_os("SystemRoot").unwrap_or_default()).join("System32\\WindowsPowerShell\\v1.0\\powershell.exe");
        let mut c = std::process::Command::new(ps);
        c.args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File"]).arg(s).creation_flags(0x0800_0000);
        if tirar { c.arg("-Remover"); }
        let r = c.output().map_err(|e| format!("Não consegui abrir o instalador: {e}"))?;
        let t = String::from_utf8_lossy(&r.stdout).trim().to_string();
        if r.status.success() { Ok(t) } else { Err(if t.is_empty() { "O instalador da Adobe não terminou".into() } else { t }) }
    }).await
}
#[tauri::command]
async fn atualizar_app(n: N<'_>, app: tauri::AppHandle) -> Result<(), String> {
    let f = fora(&n, |n| n.app_novo()).await?;
    std::process::Command::new(f).args(["/P", "/R"]).spawn().map_err(|e| format!("Não consegui abrir o instalador: {e}"))?;
    app.exit(0);
    Ok(())
}

pub fn abrir() {
    let n = Arc::new(nucleo());
    // Falhou aqui, falha de novo na próxima mudança, com o motivo na tela.
    let _ = n.recuperar();
    tauri::Builder::default()
        .manage(n)
        .setup(|a| { if cfg!(feature = "ensaio") { if let Some(j) = a.get_webview_window("main") { let _ = j.set_title("PrimeMod (ensaio)"); } } Ok(()) })
        .invoke_handler(tauri::generate_handler![estado, instalar, voltar, remover, remover_tudo, gravador, por_gravador, atualizar_app])
        .run(tauri::generate_context!())
        .expect("a janela não abriu");
}

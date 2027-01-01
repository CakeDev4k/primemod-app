//! A janela só pede; disco, rede e conferência ficam aqui.
mod assinatura;
mod efeito;
mod ligados;
mod lista;
#[cfg(target_os = "macos")]
mod mac;
mod nucleo;
mod origem;
mod parceiro;
mod premiere;
mod troca;

use nucleo::{Estado, Nucleo, PAINEL};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{Emitter, State};
#[cfg(any(windows, feature = "ensaio"))]
use tauri::Manager;

const MAC: bool = cfg!(target_os = "macos");
/// Onde ficam as versões publicadas: o site só aponta para a versão mais nova no GitHub (next.config.ts de lá), e assim o endereço não muda
/// se ela mudar de casa. As do Mac ficam na pasta `mac` de lá.
#[cfg(not(feature = "ensaio"))]
const ORIGEM: &str = "https://www.threshold-editor.com/primemod/versoes";
/// Os mods vêm dentro do instalador: ele serve sem internet, e antes de haver um endereço. O que estiver publicado e for mais novo ganha.
/// `primemod --de <pasta>`: só daquela pasta. A assinatura é conferida do mesmo jeito.
#[cfg(not(feature = "ensaio"))]
fn origens() -> Vec<origem::Origem> {
    use origem::Origem;
    let a: Vec<_> = std::env::args_os().collect();
    if let Some(p) = a.iter().position(|x| x == "--de").and_then(|i| a.get(i + 1)) { return vec![Origem::Pasta(p.into())]; }
    let mut v = vec![];
    // Ao lado do .exe; no Mac, em PrimeMod.app/Contents/Resources.
    let dele = std::env::current_exe().ok().and_then(|e| Some(if MAC { e.parent()?.parent()?.join("Resources") } else { e.parent()?.to_path_buf() })).map(|p| p.join("pacote"));
    if let Some(p) = dele.filter(|p| p.join("lista.json").is_file()) { v.push(Origem::Embutida(p)); }
    if !ORIGEM.is_empty() || v.is_empty() { v.push(Origem::de(&if MAC && !ORIGEM.is_empty() { format!("{ORIGEM}/mac") } else { ORIGEM.into() })); }
    v
}
type N<'a> = State<'a, Arc<Nucleo>>;

#[cfg(all(windows, not(feature = "ensaio")))]
fn nucleo() -> Nucleo {
    let pasta = |v: &str| PathBuf::from(std::env::var_os(v).unwrap_or_default());
    Nucleo {
        cep: pasta("APPDATA").join("Adobe\\CEP\\extensions"), local: pasta("LOCALAPPDATA").join("ThresholdMods"), remoto: pasta("APPDATA").join("ThresholdMods"),
        chave: include_str!("../../chave-publica.txt").trim().into(), origens: origens(), aberto: premiere::aberto, premieres: premiere::versoes(),
        efeitos: efeito::pasta(), elevar: |_, por, tirar| efeito::elevar(por, tirar), mac: false, depurar: None,
    }
}
#[cfg(all(target_os = "macos", not(feature = "ensaio")))]
fn nucleo() -> Nucleo {
    let s = mac::suporte();
    Nucleo {
        // As duas pastas do app não podem ser a mesma: cada uma tem a sua `trocas`.
        cep: s.join("Adobe/CEP/extensions"), local: s.join("ThresholdMods/PrimeMod"), remoto: s.join("ThresholdMods"),
        chave: include_str!("../../chave-publica.txt").trim().into(), origens: origens(), aberto: premiere::aberto, premieres: premiere::versoes(),
        efeitos: efeito::pasta(), elevar: |_, por, tirar| mac::elevar(por, tirar, &idioma_guardado()), mac: true, depurar: Some(mac::depurar),
    }
}
#[cfg(feature = "ensaio")]
fn nucleo() -> Nucleo {
    fn raiz() -> PathBuf { std::env::var_os("PRIMEMOD_ENSAIO").expect("abra pelo ensaio.ps1").into() }
    let r = raiz();
    Nucleo {
        cep: r.join("cep"), local: r.join("local"), remoto: r.join("remoto"), chave: std::fs::read_to_string(r.join("chave.txt")).unwrap().trim().into(),
        origens: vec![origem::Origem::Pasta(r.join("pacote"))], aberto: || raiz().join("premiere-aberto").exists(), premieres: premiere::versoes(),
        // Sem administrador: a pasta da Adobe também é de mentira. O arquivo faz as vezes de quem recusa.
        efeitos: r.join("efeitos"), elevar: |n, por, tirar| if raiz().join("recusar").exists() { Err(efeito::RECUSADO.into()) } else { efeito::fazer(&n.chave, &n.efeitos, por, tirar, MAC).map_err(efeito::motivo) },
        mac: MAC, depurar: MAC.then_some(|ligar, nota| if ligar { std::fs::write(nota, "{}") } else { let _ = std::fs::remove_file(nota); Ok(()) }.map_err(|e| e.to_string())),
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
        if escolhas { n.esquecer_criados(); }
        if escolhas && !cfg!(feature = "ensaio") { esquecer(); }
        Ok(())
    }).await
}
/// Quais mods instalados estão ligados. Com `id`, muda um antes. Vale com o Premiere aberto. No Mac não há o que ligar: vem vazio.
#[tauri::command]
async fn ligados(n: N<'_>, id: Option<String>, ligado: bool) -> Result<std::collections::BTreeMap<String, ligados::Escolha>, String> {
    fora(&n, move |n| {
        let ids = n.instalados();
        if let Some(id) = &id {
            if !ids.contains(id) { return Err("Este mod não está instalado".into()); }
            mudar_ligado(n, id, ligado).map_err(|_| "Não consegui salvar".to_string())?;
        }
        Ok(ver_ligados(&ids))
    }).await
}
#[cfg(feature = "ensaio")]
fn ver_ligados(ids: &[String]) -> std::collections::BTreeMap<String, ligados::Escolha> { ligados::arquivo::ler(ids) }
#[cfg(feature = "ensaio")]
fn mudar_ligado(_: &Nucleo, id: &str, v: bool) -> std::io::Result<()> { ligados::arquivo::gravar(id, v) }
#[cfg(all(windows, not(feature = "ensaio")))]
fn ver_ligados(ids: &[String]) -> std::collections::BTreeMap<String, ligados::Escolha> { ligados::registro::ler(ligados::registro::RAIZ, ids) }
#[cfg(all(windows, not(feature = "ensaio")))]
fn mudar_ligado(n: &Nucleo, id: &str, v: bool) -> std::io::Result<()> {
    ligados::registro::gravar(ligados::registro::RAIZ, id, v)?;
    if v && (n.aberto)() { ligados::registro::acordar(&n.local); }
    Ok(())
}
#[cfg(all(target_os = "macos", not(feature = "ensaio")))]
fn ver_ligados(_: &[String]) -> std::collections::BTreeMap<String, ligados::Escolha> { Default::default() }
#[cfg(all(target_os = "macos", not(feature = "ensaio")))]
fn mudar_ligado(_: &Nucleo, _: &str, _: bool) -> std::io::Result<()> { Ok(()) }
#[tauri::command]
async fn gravador(n: N<'_>) -> Result<&'static str, String> {
    // Quem abre pelo terminal vê que a página carregou: no Mac é por aqui que o teste sabe.
    if !PAGINA_VIVA.swap(true, Ordering::Relaxed) { use std::io::Write; let _ = writeln!(std::io::stderr(), "pagina viva"); }
    Ok(premiere::gravador(&n.premieres)) }
/// O plugin que grava o Parenting entra pelo instalador da própria Adobe; o script vem dentro do painel.
#[tauri::command]
async fn por_gravador(n: N<'_>, tirar: bool) -> Result<String, String> {
    fora(&n, move |n| {
        if cfg!(feature = "ensaio") { return Err("No ensaio o gravador não é instalado".into()); }
        if (n.aberto)() { return Err("Feche o Premiere e tente de novo. Nada foi mudado".into()); }
        por_gravador_em(&n.cep.join(PAINEL), tirar)
    }).await
}
#[cfg(target_os = "macos")]
fn por_gravador_em(painel: &Path, tirar: bool) -> Result<String, String> { mac::por_gravador(painel, tirar, || premiere::gravador(&[]) == "sim") }
#[cfg(windows)]
fn por_gravador_em(painel: &Path, tirar: bool) -> Result<String, String> {
        let s = painel.join("instalar-gravador.ps1");
        if !s.is_file() { return Err("Instale o painel antes".into()); }
        use std::os::windows::process::CommandExt;
        let ps = PathBuf::from(std::env::var_os("SystemRoot").unwrap_or_default()).join("System32\\WindowsPowerShell\\v1.0\\powershell.exe");
        let mut c = std::process::Command::new(ps);
        c.args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File"]).arg(s).creation_flags(0x0800_0000);
        if tirar { c.arg("-Remover"); }
        let r = c.output().map_err(|e| format!("Não consegui abrir o instalador: {e}"))?;
        let t = String::from_utf8_lossy(&r.stdout).trim().to_string();
        if r.status.success() { Ok(t) } else { Err(if t.is_empty() { "O instalador da Adobe não terminou".into() } else { t }) }
}
/// O idioma escolhido, ou "" na primeira vez. No Windows fica no registro, de onde o painel dentro do Premiere lê; no Mac, num
/// arquivo ao lado do que o Parenting usa.
#[cfg(all(windows, not(feature = "ensaio")))]
mod escolhas {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    const CHAVE: &str = "Software\\ThresholdMods\\Config";
    pub fn idioma_guardado() -> String { RegKey::predef(HKEY_CURRENT_USER).open_subkey(CHAVE).and_then(|k| k.get_value("Idioma")).unwrap_or_default() }
    pub fn guardar_idioma(l: &str) -> std::io::Result<()> { RegKey::predef(HKEY_CURRENT_USER).create_subkey(CHAVE).and_then(|(k, _)| k.set_value("Idioma", &l)) }
    pub fn esquecer() { let _ = RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all("Software\\ThresholdMods"); }
}
#[cfg(any(target_os = "macos", feature = "ensaio"))]
mod escolhas {
    fn arquivo() -> std::path::PathBuf {
        #[cfg(feature = "ensaio")]
        return std::path::PathBuf::from(std::env::var_os("PRIMEMOD_ENSAIO").unwrap_or_default()).join("idioma.txt");
        #[cfg(not(feature = "ensaio"))]
        crate::mac::suporte().join("ThresholdMods/idioma.txt")
    }
    pub fn idioma_guardado() -> String { std::fs::read_to_string(arquivo()).unwrap_or_default().trim().into() }
    pub fn guardar_idioma(l: &str) -> std::io::Result<()> { let f = arquivo(); std::fs::create_dir_all(f.parent().unwrap_or(&f))?; std::fs::write(f, l) }
    /// O opcoes.json é do painel do Mac. O que ele guarda dos projetos, como efeito pausado e expressão, não é escolha e fica.
    pub fn esquecer() { let f = arquivo(); for a in [f.clone(), f.with_file_name("opcoes.json")] { let _ = std::fs::remove_file(a); } let _ = f.parent().map(std::fs::remove_dir); }
}
use escolhas::{esquecer, guardar_idioma, idioma_guardado};
#[tauri::command]
async fn idioma(novo: Option<String>) -> Result<String, String> {
    let Some(l) = novo else { return Ok(idioma_guardado()) };
    if !["pt", "en", "es", "fr", "de", "it", "ja", "ko", "ru", "zh"].contains(&l.as_str()) { return Err("Idioma desconhecido".into()); }
    guardar_idioma(&l).map(|_| l).map_err(|e| format!("Não consegui guardar o idioma: {e}"))
}
/// Onde apoiar o projeto. Sem endereço, o botão não aparece. O endereço é da marca: nunca uma chave Pix ou um nome de pessoa.
const APOIOS: [(&str, &str); 2] = [("livepix", "https://livepix.gg/editorthreshold"), ("kofi", "https://ko-fi.com/thresholdeditor")];
/// Sem nome, diz quais existem; com um, abre a página dele no navegador.
#[tauri::command]
async fn apoiar(onde: Option<String>) -> Result<Vec<&'static str>, String> {
    let ha = || APOIOS.iter().filter(|a| !a.1.is_empty());
    let Some(q) = onde else { return Ok(ha().map(|a| a.0).collect()) };
    navegar(ha().find(|a| a.0 == q).ok_or("Não consegui abrir o navegador")?.1).map(|_| vec![])
}
#[cfg(target_os = "macos")]
fn navegar(url: &str) -> Result<(), String> { std::process::Command::new("/usr/bin/open").arg(url).status().ok().filter(|s| s.success()).map(|_| ()).ok_or_else(|| "Não consegui abrir o navegador".into()) }
#[cfg(windows)]
fn navegar(url: &str) -> Result<(), String> {
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let w = |t: &str| t.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let (a, u) = (w("open"), w(url));
    // Até 32 é erro, na conta do Windows.
    let r = unsafe { ShellExecuteW(std::ptr::null_mut(), a.as_ptr(), u.as_ptr(), std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL) };
    if r as usize > 32 { Ok(()) } else { Err("Não consegui abrir o navegador".into()) }
}
/// Uma extensão de outra pessoa: "versao" (a instalada, ou ""), "perfil", "codigo" ou "instalar".
#[tauri::command]
async fn parceiro(n: N<'_>, id: String, oque: String) -> Result<String, String> {
    if let "perfil" | "codigo" = oque.as_str() { return navegar(parceiro::pagina(&id, oque == "perfil").ok_or("Não conheço esta extensão")?).map(|_| String::new()); }
    let p = parceiro::achar(&id)?;
    match oque.as_str() {
        "versao" => Ok(parceiro::versao(&n.cep, p)),
        "instalar" => fora(&n, move |n| {
            if MAC || cfg!(feature = "ensaio") { return Err(if MAC { "Esta extensão só tem instalador para Windows" } else { "No ensaio nada de fora é instalado" }.into()); }
            if (n.aberto)() { return Err("Feche o Premiere e tente de novo. Nada foi mudado".into()); }
            parceiro::instalar(p).map(|_| String::new())
        }).await,
        _ => Err("Não conheço esta extensão".into()),
    }
}
/// Quem chama sai em seguida: o app novo só entra no lugar deste depois disso.
fn trocar_app(n: &Nucleo) -> Result<(), String> {
    let f = n.app_novo()?;
    #[cfg(target_os = "macos")]
    return mac::trocar_app(&f);
    // /UPDATE: por cima do que está aqui, sem passar pelo desinstalador, que perguntaria se é para tirar os mods.
    #[cfg(windows)]
    std::process::Command::new(f).args(["/P", "/R", "/UPDATE"]).spawn().map(|_| ()).map_err(|e| format!("Não consegui abrir o instalador: {e}"))
}
#[tauri::command]
async fn atualizar_app(n: N<'_>, app: tauri::AppHandle) -> Result<(), String> {
    fora(&n, trocar_app).await?;
    app.exit(0);
    Ok(())
}

/// A página chama `gravador` assim que carrega.
static PAGINA_VIVA: AtomicBool = AtomicBool::new(false);
#[cfg(windows)]
const RESERVA: &str = "PRIMEMOD_RESERVA";

/// O WebView2 às vezes não cria o processo da página, e a janela fica preta sem erro nenhum. Sem sinal dela, o app se
/// reabre uma vez, com outra pasta de dados para não cair no mesmo processo travado; na segunda, avisa.
#[cfg(windows)]
fn vigiar(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let espera = if cfg!(feature = "ensaio") { 5 } else { 20 };
        std::thread::sleep(std::time::Duration::from_secs(espera));
        let muda = cfg!(feature = "ensaio") && std::env::var("PRIMEMOD_MUDA").is_ok_and(|v| v == "sempre" || std::env::var_os(RESERVA).is_none());
        if PAGINA_VIVA.load(Ordering::Relaxed) && !muda { return; }
        if std::env::var_os(RESERVA).is_none() {
            let dados = app.path().app_local_data_dir().map(|p| p.join("reserva"));
            if let (Ok(eu), Ok(dados)) = (std::env::current_exe(), dados) {
                let novo = std::process::Command::new(eu).args(std::env::args_os().skip(1)).env(RESERVA, "1").env("WEBVIEW2_USER_DATA_FOLDER", dados).spawn();
                if novo.is_ok() { app.exit(0); return; }
            }
        }
        use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONWARNING};
        let w = |t: &str| t.encode_utf16().chain([0]).collect::<Vec<u16>>();
        let t = match idioma_guardado().as_str() {
            "pt" => "A janela do PrimeMod não carregou.\n\nReinicie o Windows e tente de novo. Se continuar, repare o \"Microsoft Edge WebView2 Runtime\" em Aplicativos instalados.\n\nNada foi mudado no Premiere.",
            "es" => "La ventana de PrimeMod no se cargó.\n\nReinicia Windows e inténtalo de nuevo. Si continúa, repara \"Microsoft Edge WebView2 Runtime\" en Aplicaciones instaladas.\n\nNo se cambió nada en Premiere.",
            _ => "The PrimeMod window did not load.\n\nRestart Windows and try again. If it continues, repair \"Microsoft Edge WebView2 Runtime\" in Installed apps.\n\nNothing was changed in Premiere.",
        };
        let (t, n) = (w(t), w("PrimeMod"));
        unsafe { MessageBoxW(std::ptr::null_mut(), t.as_ptr(), n.as_ptr(), MB_ICONWARNING); }
        app.exit(1);
    });
}

/// `primemod --sem-janela estado | instalar | atualizar | remover | tem | gravador | tirar-gravador | app`: o mesmo que os botões fazem, sem abrir a janela. É por aqui que o
/// desinstalador do Windows tira o painel e os mods, e que os testes rodam onde ninguém clica. Escreve uma linha em JSON.
/// Saída: 0 certo, 1 não deu, 2 o Premiere está aberto, 3 não há nada instalado (`tem`).
fn sem_janela(args: &[std::ffi::OsString]) -> Option<i32> {
    let oque = args.iter().position(|a| a == "--sem-janela").map(|i| args.get(i + 1).map(|a| a.to_string_lossy().into_owned()).unwrap_or_default())?;
    let mut n = nucleo();
    let recado = n.recuperar().err().unwrap_or_default();
    let r = match oque.as_str() {
        "estado" => Ok(()),
        "tem" => return Some(if n.tem_algo() { 0 } else { 3 }),
        "atualizar" => return Some(n.sozinho(std::time::Duration::from_secs(if cfg!(feature = "ensaio") { 1 } else { 5 }))),
        "instalar" => {
            if let Ok(eu) = std::env::current_exe() { n.anotar_programa(&eu); }
            let (l, r) = n.lista(true);
            // Quem ainda não tem um mod leva os que servem em algum Premiere daqui, como em "Instalar tudo".
            let ids: Vec<String> = n.estado(l.as_ref(), String::new()).mods.into_iter().filter(|m| !m.nova.is_empty() && !matches!(m.premiere, "nao" | "testar")).map(|m| m.id).collect();
            if l.is_none() { Err(r) } else { n.instalar(&ids, true, &|_, _| {}) }
        }
        "remover" => n.remover_tudo(),
        "gravador" | "tirar-gravador" => if (n.aberto)() { Err("Feche o Premiere e tente de novo. Nada foi mudado".into()) } else { por_gravador_em(&n.cep.join(PAINEL), oque != "gravador").map(|_| ()) },
        "app" => { n.lista(true); trocar_app(&n) }
        _ => Err("Não conheço este pedido".into()),
    };
    // Só o "estado" busca de novo: os outros já buscaram, ou não precisam da lista para o que fazem.
    let e = n.estado(n.lista(oque == "estado").0.as_ref(), recado);
    let c = if r.is_ok() { 0 } else if e.aberto { 2 } else { 1 };
    // Sem ninguém lendo, escrever falha, e isso não muda o que foi feito.
    use std::io::Write;
    let _ = writeln!(std::io::stdout(), "{}", serde_json::json!({ "erro": r.err(), "gravador": premiere::gravador(&n.premieres), "estado": e }));
    Some(c)
}

pub fn abrir() {
    // Aberto por ele mesmo, como administrador, só para pôr ou tirar um efeito: sem janela.
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    if let Some(c) = efeito::pedido(include_str!("../../chave-publica.txt").trim(), &args) { std::process::exit(c); }
    if let Some(c) = sem_janela(&args) { std::process::exit(c); }
    let n = Arc::new(nucleo());
    // Falhou aqui, falha de novo na próxima mudança, com o motivo na tela.
    let _ = n.recuperar();
    if let Ok(eu) = std::env::current_exe() { n.anotar_programa(&eu); }
    tauri::Builder::default()
        .manage(n)
        .setup(|_a| {
            #[cfg(windows)]
            vigiar(_a.handle().clone());
            #[cfg(feature = "ensaio")]
            if let Some(j) = _a.get_webview_window("main") { let _ = j.set_title("PrimeMod (ensaio)"); }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![estado, ligados, instalar, voltar, remover, remover_tudo, gravador, por_gravador, idioma, apoiar, parceiro, atualizar_app])
        .run(tauri::generate_context!())
        .expect("a janela não abriu");
}

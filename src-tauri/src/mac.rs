//! O que só existe no Mac: pedir a senha, o modo que aceita painel sem assinatura, o gravador e a troca do próprio app.
//! Nada aqui passa por um terminal com texto montado: cada caminho vai como argumento.
use crate::efeito;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::Command;

pub fn suporte() -> PathBuf { PathBuf::from(std::env::var_os("HOME").unwrap_or_default()).join("Library/Application Support") }

fn rodar(c: &mut Command) -> Result<String, String> {
    let s = c.output().map_err(|e| e.to_string())?;
    if s.status.success() { Ok(String::from_utf8_lossy(&s.stdout).trim().into()) } else { Err(String::from_utf8_lossy(&s.stderr).trim().into()) }
}

// ------------------------------------------------------------ senha

/// O pedido de senha é do próprio macOS. O `quoted form` monta a linha: nome de usuário com aspas ou espaço não a quebra.
const SENHA: &str = r#"on run argv
  set linha to ""
  repeat with i from 2 to count of argv
    set linha to linha & " " & quoted form of (item i of argv)
  end repeat
  try
    do shell script linha with prompt (item 1 of argv) with administrator privileges
    return "0"
  on error mensagem number numero
    return numero as text
  end try
end run"#;

#[cfg_attr(feature = "ensaio", allow(dead_code))]
pub fn elevar(por: &[PathBuf], tirar: &[String], idioma: &str) -> Result<(), String> {
    let eu = std::env::current_exe().map_err(|e| e.to_string())?;
    let pedido = match idioma { "pt" => "O PrimeMod quer mudar os efeitos de vídeo do Premiere.", "es" => "PrimeMod quiere cambiar los efectos de vídeo de Premiere.", _ => "PrimeMod wants to change the video effects in Premiere." };
    let mut c = Command::new("/usr/bin/osascript");
    c.args(["-e", SENHA, pedido]).arg(eu).arg("--efeito");
    for p in por { c.arg("--por").arg(p); }
    for n in tirar { c.args(["--tirar", n]); }
    match rodar(&mut c)?.parse() {
        Ok(0) => Ok(()),
        Ok(-128) => Err(efeito::RECUSADO.into()), // a pessoa fechou o pedido
        Ok(n) => Err(efeito::motivo(n)),
        Err(_) => Err(efeito::motivo(-1)),
    }
}

// ------------------------------------------------------------ painel sem assinatura

/// Uma chave por versão do CEP: 9 e 10 no Premiere 2020, 11 do 2022 ao 2025, 12 do 2026 em diante, e a próxima.
const CEP: std::ops::RangeInclusive<u8> = 9..=13;
type Antes = BTreeMap<String, Option<String>>;

fn defaults(n: &str, o: &[&str]) -> Result<String, String> { rodar(Command::new("/usr/bin/defaults").args([o[0], &format!("com.adobe.CSXS.{n}"), "PlayerDebugMode"]).args(&o[1..])) }

/// O `nota` guarda como estava cada chave que o app mudou, e só essas voltam. O que já estava ligado é da pessoa.
pub fn depurar(ligar: bool, nota: &Path) -> Result<(), String> { depurar_com(ligar, nota, defaults) }
fn depurar_com(ligar: bool, nota: &Path, d: impl Fn(&str, &[&str]) -> Result<String, String>) -> Result<(), String> {
    let erro = |e: String| format!("Não consegui mudar o modo de extensões sem assinatura: {e}");
    let mut antes: Antes = std::fs::read(nota).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    if ligar {
        for n in CEP.map(|n| n.to_string()) {
            let agora = d(&n, &["read"]).ok();
            if agora.as_deref() == Some("1") { continue; }
            antes.entry(n.clone()).or_insert(agora);
            // Anotado antes de mudar: se o app cair aqui, ainda dá para devolver.
            std::fs::create_dir_all(nota.parent().unwrap_or(nota)).and_then(|_| std::fs::write(nota, serde_json::to_vec(&antes).unwrap_or_default())).map_err(|e| erro(e.to_string()))?;
            d(&n, &["write", "-string", "1"]).map_err(erro)?;
        }
        return Ok(());
    }
    for (n, v) in antes {
        match v { Some(v) => d(&n, &["write", "-string", &v]).map(|_| ()).map_err(erro)?, None => { let _ = d(&n, &["delete"]); } }
    }
    match std::fs::remove_file(nota) { Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(erro(e.to_string())), _ => Ok(()) }
}

// ------------------------------------------------------------ gravador

pub fn por_gravador(painel: &Path, tirar: bool, posto: impl Fn() -> bool) -> Result<String, String> {
    let ccx = painel.join("gravador.ccx");
    if !tirar && !ccx.is_file() { return Err("Instale o painel antes".into()); }
    let Some(adobe) = crate::premiere::instalador_da_adobe() else {
        if tirar { return Err("Tire o gravador pelo Creative Cloud, em Plug-ins".into()); }
        rodar(Command::new("/usr/bin/open").arg(ccx)).map_err(|_| "Precisa do aplicativo Creative Cloud. O resto funciona sem ele")?;
        return Ok("abriu".into());
    };
    let mut c = Command::new(adobe);
    if tirar { c.args(["--remove", "Mods gravador"]); } else { c.arg("--install").arg(ccx); }
    let r = rodar(&mut c);
    // A lista leva um instante para mudar depois que o instalador termina.
    for _ in 0..20 { if posto() != tirar { return Ok(String::new()); } std::thread::sleep(std::time::Duration::from_millis(500)); }
    Err(match r { Err(e) if !e.is_empty() => format!("O instalador da Adobe não terminou: {e}"), _ => "O instalador da Adobe não terminou".into() })
}

// ------------------------------------------------------------ o próprio app

/// Troca o app aberto pelo do .dmg, já conferido pela lista, e o abre de novo quando este sair.
pub fn trocar_app(dmg: &Path) -> Result<(), String> {
    let eu = std::env::current_exe().map_err(|e| e.to_string())?;
    let app = eu.ancestors().find(|p| p.extension().is_some_and(|x| x == "app")).ok_or("Não achei o PrimeMod na pasta Aplicativos")?.to_path_buf();
    // Aberto direto do .dmg ou do Downloads, o macOS o roda de um lugar só de leitura.
    let fora = || "Ponha o PrimeMod na pasta Aplicativos e abra por lá para atualizar".to_string();
    if app.starts_with("/Volumes") || app.to_string_lossy().contains("/AppTranslocation/") { return Err(fora()); }
    let (novo, velho, onde) = (app.with_extension("novo"), app.with_extension("velho"), dmg.with_extension("montado"));
    let _ = std::fs::remove_dir_all(&novo); let _ = std::fs::remove_dir_all(&velho);
    std::fs::create_dir_all(&onde).map_err(|e| e.to_string())?;
    rodar(Command::new("/usr/bin/hdiutil").args(["attach", "-nobrowse", "-readonly", "-quiet", "-mountpoint"]).arg(&onde).arg(dmg)).map_err(|e| format!("Não consegui abrir o instalador: {e}"))?;
    let r = rodar(Command::new("/usr/bin/ditto").arg(onde.join("PrimeMod.app")).arg(&novo)).and_then(|_| rodar(Command::new("/usr/bin/codesign").args(["--verify", "--deep", "--strict"]).arg(&novo)));
    let _ = rodar(Command::new("/usr/bin/hdiutil").args(["detach", "-quiet", "-force"]).arg(&onde)); let _ = std::fs::remove_dir(&onde);
    if let Err(e) = r { let _ = std::fs::remove_dir_all(&novo); return Err(if e.contains("ermission") || e.contains("ead-only") { fora() } else { format!("Não consegui abrir o instalador: {e}") }); }
    // Um app aberto pode ser renomeado: o que já está na memória continua.
    std::fs::rename(&app, &velho).map_err(|_| fora())?;
    if let Err(e) = std::fs::rename(&novo, &app) { let _ = std::fs::rename(&velho, &app); return Err(e.to_string()); }
    let _ = std::fs::remove_dir_all(&velho); let _ = std::fs::remove_file(dmg);
    Command::new("/bin/sh").args(["-c", "while kill -0 \"$1\" 2>/dev/null; do sleep 0.2; done; open \"$0\""]).arg(&app).arg(std::process::id().to_string()).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::cell::RefCell;
    #[test]
    fn modo_volta_a_ser_o_da_pessoa() {
        let t = tempfile::tempdir().unwrap(); let nota = t.path().join("app").join("depuracao.json");
        let k = RefCell::new(BTreeMap::from([("10".to_string(), "1".to_string()), ("11".to_string(), "0".to_string())]));
        let era = k.borrow().clone();
        let d = |n: &str, o: &[&str]| { let mut k = k.borrow_mut(); match o[0] { "read" => k.get(n).cloned().ok_or("não há".into()), "write" => { k.insert(n.into(), o[2].into()); Ok(String::new()) }, _ => k.remove(n).ok_or("não há".to_string()) } };
        for _ in 0..2 { depurar_com(true, &nota, d).unwrap(); }
        assert!(CEP.map(|n| n.to_string()).all(|n| k.borrow().get(&n).is_some_and(|v| v == "1")));
        for _ in 0..2 { depurar_com(false, &nota, d).unwrap(); }
        assert_eq!(*k.borrow(), era);
        assert!(!nota.exists());
    }
}

//! O efeito de vídeo que um mod traz (.aex). O Premiere só o acha na pasta de efeitos da Adobe, que pede administrador:
//! o app se abre de novo elevado só para copiar ou apagar, e essa cópia confere a assinatura outra vez, por conta própria.
use crate::assinatura::sha256;
use crate::lista::{ler_lacre, nome_de_efeito, Lacre};
use std::path::{Path, PathBuf};

const EM_USO: i32 = 10;
const TROCADO: i32 = 11;
const FALHOU: i32 = 12;
pub const RECUSADO: &str = "Sem a permissão de administrador, o efeito não pode ser mudado";

/// A pasta que o Premiere, o After e o Media Encoder leem ao abrir.
pub fn pasta() -> PathBuf { PathBuf::from(std::env::var_os("ProgramFiles").unwrap_or_default()).join("Adobe\\Common\\Plug-ins\\7.0\\MediaCore\\Threshold") }

/// Nome e SHA-256 dos efeitos que o lacre de um mod traz.
pub fn do_lacre(l: &Lacre) -> impl Iterator<Item = (&str, &str)> { l.arquivos.iter().filter_map(|(a, h)| Some((a.strip_suffix(".aex")?, h.as_str()))) }
fn arquivo(base: &Path, nome: &str) -> PathBuf { base.join(nome).join(format!("{nome}.aex")) }
pub fn posto(base: &Path, nome: &str) -> bool { arquivo(base, nome).exists() }
pub fn igual(base: &Path, nome: &str, h: &str) -> bool { std::fs::read(arquivo(base, nome)).is_ok_and(|b| sha256(&b) == h) }

/// O que o app elevado faz. `por`: pastas de mod com lacre, com o id no fim do caminho. `tirar`: nomes de efeito.
/// Nada do que vem de fora é aceito sem conferir, e só se mexe em `base`.
pub fn fazer(chave: &str, base: &Path, por: &[PathBuf], tirar: &[String]) -> Result<(), i32> {
    let mut vai = vec![];
    for p in por {
        let ler = |f: &str| std::fs::read(p.join(f)).map_err(|_| TROCADO);
        let id = p.file_name().and_then(|n| n.to_str()).ok_or(TROCADO)?;
        let l = ler_lacre(chave, id, &ler("lacre.txt")?, &ler("lacre.assinatura")?).ok_or(TROCADO)?;
        for (nome, h) in do_lacre(&l) {
            // O que se grava é o que foi conferido, e não o arquivo de novo: ele pode mudar no meio.
            let b = ler(&format!("{nome}.aex"))?;
            if !nome_de_efeito(nome) || sha256(&b) != h { return Err(TROCADO); }
            vai.push((nome.to_string(), b));
        }
    }
    if !tirar.iter().all(|n| nome_de_efeito(n)) { return Err(TROCADO); }
    // 5 e 32: o After ou o Media Encoder está com o efeito carregado.
    let erro = |e: std::io::Error| if matches!(e.raw_os_error(), Some(5 | 32)) { EM_USO } else { FALHOU };
    for (nome, b) in vai {
        let (f, novo) = (arquivo(base, &nome), base.join(&nome).join("novo"));
        let r = std::fs::create_dir_all(base.join(&nome)).and_then(|_| std::fs::write(&novo, b)).and_then(|_| std::fs::rename(&novo, &f));
        if let Err(e) = r { let _ = std::fs::remove_file(&novo); let _ = std::fs::remove_dir(base.join(&nome)); return Err(erro(e)); }
    }
    for nome in tirar {
        match std::fs::remove_file(arquivo(base, nome)) { Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(erro(e)), _ => {} }
        // Só saem se ficaram vazias.
        let _ = std::fs::remove_dir(base.join(nome));
        let _ = std::fs::remove_dir(base);
    }
    Ok(())
}

pub fn motivo(codigo: i32) -> String {
    match codigo {
        EM_USO => "O efeito está em uso. Feche o Premiere, o After Effects e o Media Encoder e tente de novo".into(),
        TROCADO => "O efeito chegou diferente do que a assinatura diz".into(),
        _ => "O Windows não deixou mudar a pasta de efeitos da Adobe".into(),
    }
}

/// `primemod.exe --efeito [--por <pasta>]… [--tirar <nome>]…`: é assim que o app se chama elevado. Devolve o código de saída.
pub fn pedido(chave: &str, args: &[std::ffi::OsString]) -> Option<i32> {
    if args.first()? != "--efeito" { return None; }
    let (mut por, mut tirar) = (vec![], vec![]);
    for par in args[1..].chunks(2) {
        match par { [o, v] if o == "--por" => por.push(PathBuf::from(v)), [o, v] if o == "--tirar" => tirar.push(v.to_string_lossy().into_owned()), _ => return Some(TROCADO) }
    }
    Some(fazer(chave, &pasta(), &por, &tirar).err().unwrap_or(0))
}

/// Pede a permissão ao Windows e espera acabar.
#[cfg_attr(any(test, feature = "ensaio"), allow(dead_code))]
pub fn elevar(por: &[PathBuf], tirar: &[String]) -> Result<(), String> {
    use crate::premiere::w;
    use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, ERROR_CANCELLED};
    use windows_sys::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject, INFINITE};
    use windows_sys::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};
    let mut a = "--efeito".to_string();
    // Caminho do Windows não tem aspas, e nenhum destes termina em barra.
    for p in por { a += &format!(" --por \"{}\"", p.to_str().ok_or("A pasta dos mods tem um nome que o Windows não lê")?); }
    for n in tirar { a += &format!(" --tirar {n}"); }
    let eu = std::env::current_exe().map_err(|e| e.to_string())?;
    let (verbo, eu, a) = (w("runas"), w(&eu.to_string_lossy()), w(&a));
    unsafe {
        let mut i: SHELLEXECUTEINFOW = std::mem::zeroed();
        i.cbSize = std::mem::size_of::<SHELLEXECUTEINFOW>() as u32;
        i.fMask = SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC;
        i.lpVerb = verbo.as_ptr(); i.lpFile = eu.as_ptr(); i.lpParameters = a.as_ptr();
        if ShellExecuteExW(&mut i) == 0 { return Err(if GetLastError() == ERROR_CANCELLED { RECUSADO.into() } else { motivo(FALHOU) }); }
        if i.hProcess.is_null() { return Err(motivo(FALHOU)); }
        let mut c = FALHOU as u32;
        WaitForSingleObject(i.hProcess, INFINITE);
        GetExitCodeProcess(i.hProcess, &mut c);
        CloseHandle(i.hProcess);
        if c == 0 { Ok(()) } else { Err(motivo(c as i32)) }
    }
}

//! O efeito de vídeo que um mod traz (.aex no Windows, .plugin no Mac). O Premiere só o acha na pasta de efeitos da Adobe, que
//! pede administrador: o app se abre de novo elevado só para copiar ou apagar, e essa cópia confere a assinatura outra vez,
//! por conta própria.
use crate::assinatura::sha256;
use crate::lista::{ler_lacre, nome_de_efeito, peca, Efeito};
use crate::troca::e_link;
use std::path::{Path, PathBuf};

const EM_USO: i32 = 10;
const TROCADO: i32 = 11;
const FALHOU: i32 = 12;
const CHEIO: i32 = 13;
pub const RECUSADO: &str = "Sem a permissão de administrador, o efeito não pode ser mudado";

/// A pasta que o Premiere, o After e o Media Encoder leem ao abrir. Fixa: o app elevado nunca recebe um destino de fora.
#[cfg(windows)]
pub fn pasta() -> PathBuf { PathBuf::from(std::env::var_os("ProgramFiles").unwrap_or_default()).join("Adobe\\Common\\Plug-ins\\7.0\\MediaCore\\Threshold") }
#[cfg(target_os = "macos")]
pub fn pasta() -> PathBuf { PathBuf::from("/Library/Application Support/Adobe/Common/Plug-ins/7.0/MediaCore/Threshold") }

fn arquivo(base: &Path, nome: &str, mac: bool) -> PathBuf { base.join(nome).join(peca(nome, mac)) }
pub fn posto(base: &Path, nome: &str, mac: bool) -> bool { arquivo(base, nome, mac).exists() }
/// O efeito que está na pasta da Adobe é este, arquivo por arquivo. Um a mais dentro de um .plugin quebra a assinatura dele.
pub fn igual(base: &Path, e: &Efeito, mac: bool) -> bool {
    let d = base.join(&e.nome);
    e.arquivos.iter().all(|(a, h)| std::fs::read(d.join(a)).is_ok_and(|b| sha256(&b) == *h))
        && (!mac || crate::nucleo::arquivos(&arquivo(base, &e.nome, mac)).len() == e.arquivos.len())
}

fn apagar(p: &Path) -> std::io::Result<()> {
    let r = match std::fs::symlink_metadata(p) { Ok(m) if m.is_dir() => std::fs::remove_dir_all(p), Ok(_) => std::fs::remove_file(p), Err(e) => Err(e) };
    match r { Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()), r => r }
}
/// O que está em `novo` vira o final. Um arquivo entra por cima de uma vez; uma pasta não, então a de agora espera ao lado e volta se der errado.
fn trocar(novo: &Path, fim: &Path, velho: &Path) -> std::io::Result<()> {
    if !fim.is_dir() { return std::fs::rename(novo, fim); }
    std::fs::rename(fim, velho)?;
    if let Err(e) = std::fs::rename(novo, fim) { let _ = std::fs::rename(velho, fim); return Err(e); }
    let _ = apagar(velho);
    Ok(())
}
/// Os programas dentro do .plugin têm de poder rodar, e todos precisam conseguir ler.
#[cfg(unix)]
fn permitir(raiz: &Path) -> std::io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    let por = |p: &Path, m: u32| std::fs::set_permissions(p, std::fs::Permissions::from_mode(m));
    por(raiz, 0o755)?;
    for f in std::fs::read_dir(raiz)?.flatten() {
        let p = f.path();
        if p.is_dir() { permitir(&p)?; } else { por(&p, if raiz.ends_with("Contents/MacOS") { 0o755 } else { 0o644 })?; }
    }
    Ok(())
}
#[cfg(not(unix))]
fn permitir(_: &Path) -> std::io::Result<()> { Ok(()) }

/// O que o app elevado faz. `por`: pastas de mod com lacre, com o id no fim do caminho. `tirar`: nomes de efeito.
/// Nada do que vem de fora é aceito sem conferir, e só se mexe em `base`.
pub fn fazer(chave: &str, base: &Path, por: &[PathBuf], tirar: &[String], mac: bool) -> Result<(), i32> {
    let mut vai = vec![];
    for p in por {
        let ler = |f: &str| std::fs::read(p.join(f)).map_err(|_| TROCADO);
        let id = p.file_name().and_then(|n| n.to_str()).ok_or(TROCADO)?;
        let l = ler_lacre(chave, id, &ler("lacre.txt")?, &ler("lacre.assinatura")?, mac).ok_or(TROCADO)?;
        for e in l.efeitos(mac) {
            // O que se grava é o que foi conferido, e não o arquivo de novo: ele pode mudar no meio.
            let mut bs = vec![];
            for (a, h) in &e.arquivos { let b = ler(a)?; if sha256(&b) != *h { return Err(TROCADO); } bs.push((a.clone(), b)); }
            vai.push((e.nome, bs));
        }
    }
    if !tirar.iter().all(|n| nome_de_efeito(n)) { return Err(TROCADO); }
    // 5 e 32: o After ou o Media Encoder está com o efeito carregado. No Mac, 5 é outra coisa, e nada fica preso assim.
    let erro = |e: std::io::Error| if e.kind() == std::io::ErrorKind::StorageFull { CHEIO } else if !mac && matches!(e.raw_os_error(), Some(5 | 32)) { EM_USO } else { FALHOU };
    // Uma pasta ligada levaria a escrita, como administrador, para outro lugar.
    if e_link(base) || vai.iter().map(|v| &v.0).chain(tirar).any(|n| e_link(&base.join(n))) { return Err(FALHOU); }
    for (nome, bs) in vai {
        let (d, fim, topo) = (base.join(&nome), arquivo(base, &nome, mac), peca(&nome, mac));
        let (novo, velho) = (d.join("novo"), d.join("velho"));
        let r = (|| {
            std::fs::create_dir_all(&d)?;
            // O que uma queda no meio da troca deixou.
            if !fim.exists() && velho.exists() { std::fs::rename(&velho, &fim)?; }
            apagar(&novo)?; apagar(&velho)?;
            for (a, b) in &bs {
                let f = match a.strip_prefix(&topo).and_then(|r| r.strip_prefix('/')) { Some(r) => novo.join(r), None => novo.clone() };
                std::fs::create_dir_all(f.parent().unwrap_or(&d))?;
                std::fs::write(f, b)?;
            }
            if mac { permitir(&d)?; }
            trocar(&novo, &fim, &velho)
        })();
        if let Err(e) = r { let _ = apagar(&novo); let _ = std::fs::remove_dir(&d); let _ = std::fs::remove_dir(base); return Err(erro(e)); }
    }
    for nome in tirar {
        apagar(&arquivo(base, nome, mac)).map_err(erro)?;
        for p in ["novo", "velho"] { let _ = apagar(&base.join(nome).join(p)); }
        // Só saem se ficaram vazias.
        let _ = std::fs::remove_dir(base.join(nome));
        let _ = std::fs::remove_dir(base);
    }
    Ok(())
}

pub fn motivo(codigo: i32) -> String {
    match codigo {
        EM_USO => "O efeito está em uso. Feche o Premiere, o After Effects e o Media Encoder e tente de novo",
        TROCADO => "O efeito chegou diferente do que a assinatura diz",
        CHEIO => "O disco está cheio. Libere espaço e tente de novo",
        _ if cfg!(target_os = "macos") => "O macOS não deixou mudar a pasta de efeitos da Adobe",
        _ => "O Windows não deixou mudar a pasta de efeitos da Adobe",
    }.into()
}

/// `primemod --efeito [--por <pasta>]… [--tirar <nome>]…`: é assim que o app se chama elevado. Devolve o código de saída.
pub fn pedido(chave: &str, args: &[std::ffi::OsString]) -> Option<i32> {
    if args.first()? != "--efeito" { return None; }
    let (mut por, mut tirar) = (vec![], vec![]);
    for par in args[1..].chunks(2) {
        match par { [o, v] if o == "--por" => por.push(PathBuf::from(v)), [o, v] if o == "--tirar" => tirar.push(v.to_string_lossy().into_owned()), _ => return Some(TROCADO) }
    }
    Some(fazer(chave, &pasta(), &por, &tirar, cfg!(target_os = "macos")).err().unwrap_or(0))
}

/// Pede a permissão ao Windows e espera acabar.
#[cfg(windows)]
#[cfg_attr(any(test, feature = "ensaio"), allow(dead_code))]
pub fn elevar(por: &[PathBuf], tirar: &[String]) -> Result<(), String> {
    use crate::premiere::w;
    use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, ERROR_ACCESS_DISABLED_BY_POLICY, ERROR_CANCELLED};
    use windows_sys::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject, INFINITE};
    use windows_sys::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_FLAG_NO_UI, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};
    let mut a = "--efeito".to_string();
    // Caminho do Windows não tem aspas, e nenhum destes termina em barra.
    for p in por { a += &format!(" --por \"{}\"", p.to_str().ok_or("A pasta dos mods tem um nome que o Windows não lê")?); }
    for n in tirar { a += &format!(" --tirar {n}"); }
    let eu = std::env::current_exe().map_err(|e| e.to_string())?;
    let (verbo, eu, a) = (w("runas"), w(&eu.to_string_lossy()), w(&a));
    unsafe {
        let mut i: SHELLEXECUTEINFOW = std::mem::zeroed();
        i.cbSize = std::mem::size_of::<SHELLEXECUTEINFOW>() as u32;
        // NO_UI tira só a caixa de erro do Windows, não a pergunta. Em PC de empresa ou escola, que nem pergunta, essa caixa seguraria o app
        // até alguém clicar nela, e o recado sai aqui de qualquer jeito.
        i.fMask = SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC | SEE_MASK_FLAG_NO_UI;
        i.lpVerb = verbo.as_ptr(); i.lpFile = eu.as_ptr(); i.lpParameters = a.as_ptr();
        if ShellExecuteExW(&mut i) == 0 { return Err(if matches!(GetLastError(), ERROR_CANCELLED | ERROR_ACCESS_DISABLED_BY_POLICY) { RECUSADO.into() } else { motivo(FALHOU) }); }
        if i.hProcess.is_null() { return Err(motivo(FALHOU)); }
        let mut c = FALHOU as u32;
        WaitForSingleObject(i.hProcess, INFINITE);
        GetExitCodeProcess(i.hProcess, &mut c);
        CloseHandle(i.hProcess);
        if c == 0 { Ok(()) } else { Err(motivo(c as i32)) }
    }
}

//! Trocar uma pasta inteira de uma vez, com volta. Só renomeia: em qualquer ponto que o PC desligue,
//! `recuperar` sabe pelas pastas que sobraram se termina ou desfaz.
use std::path::{Path, PathBuf};

pub struct Troca { pub atual: PathBuf, pub guardado: PathBuf, pub preparo: PathBuf, pub lixo: PathBuf, pub estragado: PathBuf }
type Passo = (PathBuf, PathBuf);

/// Pasta ligada a outra (junção ou atalho): é de quem desenvolve, e apagar por ela apagaria o código.
#[cfg(windows)]
pub fn e_link(p: &Path) -> bool { use std::os::windows::fs::MetadataExt; std::fs::symlink_metadata(p).is_ok_and(|m| m.file_attributes() & 0x400 != 0) }
#[cfg(unix)]
pub fn e_link(p: &Path) -> bool { std::fs::symlink_metadata(p).is_ok_and(|m| m.file_type().is_symlink()) }

fn mover(de: &Path, para: &Path) -> Result<(), String> {
    if let Some(p) = para.parent() { std::fs::create_dir_all(p).map_err(|e| format!("Não consegui criar a pasta: {e}"))?; }
    // Antivírus e indexador seguram um arquivo novo por um instante.
    let mut r = std::fs::rename(de, para);
    for _ in 0..10 {
        if r.is_ok() { break; }
        std::thread::sleep(std::time::Duration::from_millis(200));
        r = std::fs::rename(de, para);
    }
    r.map_err(|e| if cfg!(target_os = "macos") { format!("O macOS não deixou trocar os arquivos ({e}). Feche o Premiere e tente de novo") } else { format!("O Windows não deixou trocar os arquivos ({e}). Feche o Premiere e tente de novo") })
}
pub fn apagar(p: &Path) -> Result<(), String> {
    if e_link(p) { return Err("Esta pasta está ligada a outra: não mexo nela".into()); }
    match std::fs::remove_dir_all(p) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(format!("Não consegui apagar {}: {e}", p.display())),
        _ => Ok(()),
    }
}

impl Troca {
    /// O preparo vira o atual, e o atual fica guardado. `conserto`: o atual está estragado e não vale guardar.
    pub fn passos_por(&self, conserto: bool) -> Vec<Passo> {
        let mut v = vec![];
        if self.atual.exists() && conserto { v.push((self.atual.clone(), self.estragado.clone())); }
        else if self.atual.exists() {
            if self.guardado.exists() { v.push((self.guardado.clone(), self.lixo.clone())); }
            v.push((self.atual.clone(), self.guardado.clone()));
        }
        v.push((self.preparo.clone(), self.atual.clone()));
        v
    }
    pub fn passos_voltar(&self) -> Vec<Passo> {
        vec![(self.atual.clone(), self.lixo.clone()), (self.guardado.clone(), self.atual.clone()), (self.lixo.clone(), self.guardado.clone())]
    }
    fn andar(&self, passos: Vec<Passo>) -> Result<(), String> {
        for (de, para) in passos {
            if let Err(e) = mover(&de, &para) { let _ = self.recuperar(); return Err(e); }
        }
        self.recuperar()
    }
    pub fn livre(&self) -> Result<(), String> {
        if e_link(&self.atual) { Err("Esta é uma instalação de desenvolvimento: o app não mexe nela".into()) } else { Ok(()) }
    }
    /// Antes de qualquer troca, quem chama já passou por `recuperar`.
    pub fn por(&self, conserto: bool) -> Result<(), String> { self.livre()?; self.andar(self.passos_por(conserto)) }
    pub fn pode_voltar(&self) -> Result<(), String> {
        self.livre()?;
        if !self.guardado.exists() || !self.atual.exists() { return Err("Não há versão anterior guardada".into()); }
        Ok(())
    }
    pub fn voltar(&self) -> Result<(), String> {
        self.pode_voltar()?;
        self.andar(self.passos_voltar())
    }
    pub fn remover(&self) -> Result<(), String> {
        self.livre()?;
        apagar(&self.guardado)?;
        if self.atual.exists() { mover(&self.atual, &self.estragado)?; }
        self.recuperar()
    }
    /// Ao abrir o app e no fim de cada troca. Não muda nada se está tudo no lugar.
    pub fn recuperar(&self) -> Result<(), String> {
        if e_link(&self.atual) { return Ok(()); }
        if !self.atual.exists() && self.guardado.exists() { mover(&self.guardado, &self.atual)?; }
        if self.atual.exists() && !self.guardado.exists() && self.lixo.exists() { mover(&self.lixo, &self.guardado)?; }
        for p in [&self.preparo, &self.lixo, &self.estragado] { apagar(p)?; }
        Ok(())
    }
}

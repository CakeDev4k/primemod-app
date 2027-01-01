//! Extensões de outras pessoas (src/parceiros.js). O app só baixa o instalador que o autor publicou, confere e abre: não o
//! distribui nem o muda. A página diz o id; os endereços e o SHA-256 ficam aqui.
use crate::assinatura::sha256;
use crate::origem::Origem;
use std::path::Path;

pub struct Parceiro { pub id: &'static str, pub nome: &'static str, pub perfil: &'static str, pub codigo: &'static str, pub pasta: &'static str, pub arquivo: &'static str, pub sha256: &'static str }
pub const PARCEIROS: [Parceiro; 1] = [Parceiro {
    id: "br.gpiason.duocam", nome: "MultiCam Switch", perfil: "https://x.com/GuiPiason", codigo: "https://github.com/GPiason/MultiCam-Switch",
    // O endereço leva a versão: uma versão nova do autor só entra depois de conferida e posta aqui.
    pasta: "https://github.com/GPiason/MultiCam-Switch/releases/download/v5.0.0", arquivo: "MultiCam-Switch-5.0.0-Windows-x64.exe",
    sha256: "8258b8d18626b755c3b83a99eac828be7d880eca16f5eef2f65ab5346736121e",
}];
/// O pioneiro e os projetos que inspiraram este: id, perfil de quem fez e página do projeto.
pub const INSPIRA: [(&str, &str, &str); 5] = [
    ("esc-mod-manager", "https://x.com/longlivemikey", "https://elementsupply.co/products/esc-mod-manager"),
    ("better-premiere", "https://x.com/noaeditor", "https://plugins.noaeditor.pro/"),
    ("zen-mods", "https://x.com/Zengane_", "https://zengane.gumroad.com/l/zenmods"),
    ("timeline-tweaks", "https://x.com/hugoeditor_", "https://github.com/mechugo/timeline-tweaks"),
    ("sinuosa", "https://x.com/Felyxeditor", "https://github.com/FelyxArk/sinuosa"),
];
/// O perfil do autor, ou a página do projeto, de quem aparece nos créditos.
pub fn pagina(id: &str, perfil: bool) -> Option<&'static str> {
    PARCEIROS.iter().map(|p| (p.id, p.perfil, p.codigo)).chain(INSPIRA).find(|p| p.0 == id).map(|p| if perfil { p.1 } else { p.2 })
}
pub fn achar(id: &str) -> Result<&'static Parceiro, String> { PARCEIROS.iter().find(|p| p.id == id).ok_or_else(|| "Não conheço esta extensão".into()) }

/// A versão que está no Premiere, ou "" se não está.
pub fn versao(cep: &Path, p: &Parceiro) -> String {
    let t = std::fs::read_to_string(cep.join(p.id).join("CSXS").join("manifest.xml")).unwrap_or_default();
    t.split_once("ExtensionBundleVersion=\"").and_then(|(_, r)| r.split_once('"')).map(|(v, _)| v.to_string()).unwrap_or_default()
}

pub fn conferido(p: &Parceiro, de: &Origem) -> Result<Vec<u8>, String> {
    let b = de.pegar(p.arquivo)?;
    if sha256(&b) == p.sha256 { Ok(b) } else { Err(format!("O instalador do {} chegou diferente do que o autor publicou. Nada foi instalado", p.nome)) }
}
/// O instalador do autor pede sozinho a permissão de administrador e mostra os passos dele.
pub fn instalar(p: &Parceiro) -> Result<(), String> {
    let b = conferido(p, &Origem::de(p.pasta))?;
    let erro = |e: std::io::Error| format!("Não consegui abrir o instalador: {e}");
    // Pasta nova a cada vez: nada que já estivesse ali é aberto junto.
    let d = std::env::temp_dir().join(format!("primemod-{}-{}", std::process::id(), std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|t| t.as_nanos()).unwrap_or(0)));
    std::fs::create_dir(&d).map_err(erro)?;
    let f = d.join(p.arquivo);
    std::fs::write(&f, b).map_err(erro)?;
    std::process::Command::new(&f).current_dir(&d).spawn().map(|_| ()).map_err(erro)
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn parceiros_da_pagina_e_daqui_sao_os_mesmos() {
        let js = include_str!("../../src/parceiros.js");
        for p in &PARCEIROS {
            for t in [p.id, p.nome, p.perfil, p.codigo] { assert!(js.contains(&format!("'{t}'")), "{t}"); }
            let v = p.pasta.rsplit_once("/v").unwrap().1;
            assert!(js.contains(&format!("versao: '{v}'")) && p.arquivo.contains(v), "{v}");
        }
        assert_eq!(js.matches("{ id: '").count(), PARCEIROS.len() + INSPIRA.len());
        for (id, perfil, codigo) in INSPIRA { assert!(js.contains(&format!("id: '{id}'")) && js.contains(&format!("perfil: '{perfil}', codigo: '{codigo}'")), "{id}"); assert_eq!((pagina(id, true), pagina(id, false)), (Some(perfil), Some(codigo))); }
        assert!(achar("outra").is_err());
    }
    #[test]
    fn parceiro_trocado_nao_abre_e_a_versao_vem_do_manifesto() {
        let t = tempfile::tempdir().unwrap();
        let p = &PARCEIROS[0];
        assert_eq!(versao(t.path(), p), "");
        let d = t.path().join(p.id).join("CSXS");
        std::fs::create_dir_all(&d).unwrap();
        std::fs::write(d.join("manifest.xml"), "<ExtensionManifest Version=\"7.0\" ExtensionBundleVersion=\"4.5.0\">").unwrap();
        assert_eq!(versao(t.path(), p), "4.5.0");
        std::fs::write(t.path().join(p.arquivo), "outro").unwrap();
        assert!(conferido(p, &Origem::Pasta(t.path().into())).unwrap_err().contains("diferente"));
    }
    #[test]
    #[ignore = "precisa de internet"]
    fn rede_parceiro() { for p in &PARCEIROS { conferido(p, &Origem::de(p.pasta)).unwrap(); } }
}

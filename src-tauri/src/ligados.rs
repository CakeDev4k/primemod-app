//! Ligar e desligar um mod pelo app. É a mesma escolha do painel, no mesmo lugar do registro: o motor vigia essa chave e obedece na
//! hora, então aqui o Premiere pode estar aberto. Nenhum arquivo muda.
use std::collections::BTreeMap;

#[derive(serde::Serialize, Debug, PartialEq, Default, Clone)]
pub struct Escolha { pub ligado: bool, /// "queda" ou "cedo": o motor o desligou por segurança. Vazio, está tudo bem.
    pub seguro: String }

#[cfg(windows)]
#[cfg_attr(feature = "ensaio", allow(dead_code))]
pub mod registro {
    use super::*;
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    pub const RAIZ: &str = "Software\\ThresholdMods";
    fn texto(chave: &str, nome: &str) -> String { RegKey::predef(HKEY_CURRENT_USER).open_subkey(chave).and_then(|k| k.get_value(nome)).unwrap_or_default() }
    fn por(chave: &str, nome: &str, v: &str) -> std::io::Result<()> { RegKey::predef(HKEY_CURRENT_USER).create_subkey(chave)?.0.set_value(nome, &v) }
    pub fn ler(raiz: &str, ids: &[String]) -> BTreeMap<String, Escolha> {
        ids.iter().map(|id| {
            let k = format!("{raiz}\\{id}");
            let ligado = texto(&format!("{raiz}\\Config\\{id}"), "Ligado") == "1";
            let seguro = if !ligado || texto(&k, "Estado") != "seguro" { "" } else if texto(&k, "Motivo") == "queda" { "queda" } else { "cedo" };
            (id.clone(), Escolha { ligado, seguro: seguro.into() })
        }).collect()
    }
    pub fn gravar(raiz: &str, id: &str, ligado: bool) -> std::io::Result<()> {
        // Quem liga de propósito tira o mod do modo seguro. O motor faz isso quando vê a mudança; com o Premiere fechado não há motor, e
        // na abertura ele acharia "ligado" e "seguro" juntos e deixaria o mod de fora. Vem antes, para ele nunca ver o meio do caminho.
        let k = format!("{raiz}\\{id}");
        if ligado && texto(&k, "Estado") == "seguro" { por(&k, "Estado", "desligado")?; por(&k, "Motivo", "")?; }
        por(&format!("{raiz}\\Config\\{id}"), "Ligado", if ligado { "1" } else { "0" })
    }
    /// Se nenhum mod estava ligado, o motor ainda não entrou neste Premiere: o painel escondido o põe ao ver este arquivo.
    pub fn acordar(local: &std::path::Path) { let d = local.join("pedidos"); let _ = std::fs::create_dir_all(&d); let _ = std::fs::write(d.join("acordar"), ""); }
}

/// No ensaio, um arquivo na pasta dele: o registro é o dos mods de verdade.
#[cfg(feature = "ensaio")]
pub mod arquivo {
    use super::*;
    fn onde() -> std::path::PathBuf { std::path::PathBuf::from(std::env::var_os("PRIMEMOD_ENSAIO").unwrap_or_default()).join("ligados.json") }
    fn tudo() -> BTreeMap<String, bool> { std::fs::read(onde()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default() }
    pub fn ler(ids: &[String]) -> BTreeMap<String, Escolha> { let t = tudo(); ids.iter().map(|id| (id.clone(), Escolha { ligado: t.get(id) == Some(&true), ..Default::default() })).collect() }
    pub fn gravar(id: &str, ligado: bool) -> std::io::Result<()> { let mut t = tudo(); t.insert(id.into(), ligado); std::fs::write(onde(), serde_json::to_vec(&t)?) }
}

#[cfg(all(test, windows))]
mod testes {
    use super::*;
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    #[test]
    fn liga_desliga_e_sai_do_modo_seguro() {
        let raiz = format!("Software\\ThresholdMods-teste-{}", std::process::id());
        let ids = vec!["premiere-a".to_string(), "premiere-b".to_string()];
        let e = |ligado, seguro: &str| Escolha { ligado, seguro: seguro.into() };
        let ve = || { let m = registro::ler(&raiz, &ids); (m["premiere-a"].clone(), m["premiere-b"].clone()) };
        let r = std::panic::catch_unwind(|| {
            assert_eq!(ve(), (e(false, ""), e(false, "")), "sem escolha nenhuma, desligado");
            registro::gravar(&raiz, "premiere-a", true).unwrap();
            assert_eq!(ve(), (e(true, ""), e(false, "")), "um não mexe no outro");
            let k = RegKey::predef(HKEY_CURRENT_USER).create_subkey(format!("{raiz}\\premiere-a")).unwrap().0;
            k.set_value("Estado", &"seguro").unwrap(); k.set_value("Motivo", &"queda").unwrap();
            assert_eq!(ve().0, e(true, "queda"));
            registro::gravar(&raiz, "premiere-a", false).unwrap();
            assert_eq!(ve().0, e(false, ""));
            assert_eq!(k.get_value::<String, _>("Estado").unwrap(), "seguro", "desligar não apaga o motivo");
            registro::gravar(&raiz, "premiere-a", true).unwrap();
            assert_eq!(ve().0, e(true, ""));
            assert_eq!(k.get_value::<String, _>("Estado").unwrap(), "desligado");
        });
        let _ = RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all(&raiz);
        r.unwrap();
    }
}

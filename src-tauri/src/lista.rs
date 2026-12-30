//! O que há para instalar (lista.json) e o lacre de cada mod. Nada aqui é usado antes de a assinatura conferir.
use crate::assinatura::conferir;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Deserialize, Serialize, Clone, Default)]
pub struct Faixa { pub de: Option<String>, pub ate: Option<String>, #[serde(default)] pub firme: bool }
#[derive(Deserialize, Serialize, Clone)]
pub struct Mod {
    pub id: String, pub nome: String, pub resumo: String, pub autor: String, pub versao: String,
    #[serde(default)] pub grupo: String, #[serde(default)] pub icone: String, pub premiere: Faixa, pub lacre: String,
    /// O efeito de vídeo que vem com o mod, se tem.
    #[serde(default)] pub efeito: String,
}
#[derive(Deserialize, Serialize, Clone)]
pub struct Painel { pub versao: String, pub arquivos: BTreeMap<String, String> }
#[derive(Deserialize, Serialize, Clone)]
pub struct App { pub versao: String, pub arquivo: String, pub sha256: String }
#[derive(Deserialize, Serialize, Clone)]
pub struct Lista { tipo: String, pub numero: u64, pub painel: Painel, pub mods: Vec<Mod>, pub app: Option<App> }

pub fn versao(v: &str) -> Vec<u32> { v.split('.').map(|p| p.parse().unwrap_or(0)).collect() }

/// Nome que pode virar pasta de mod.
pub fn id_certo(id: &str) -> bool {
    id.len() <= 60 && id.starts_with(|c: char| c.is_ascii_lowercase()) && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}
/// Caminho que fica dentro da pasta: sem "..", sem unidade e sem os nomes que o Windows reserva.
pub fn caminho_certo(c: &str) -> bool {
    c.len() <= 160 && c.split('/').all(|p| {
        let base = p.split('.').next().unwrap_or("").to_ascii_uppercase();
        let reservado = matches!(base.as_str(), "CON" | "PRN" | "AUX" | "NUL") || (base.len() == 4 && (base.starts_with("COM") || base.starts_with("LPT")));
        !p.is_empty() && !p.starts_with('.') && !p.ends_with('.') && !reservado && p.bytes().all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
    })
}
/// Vira pasta e arquivo na pasta de efeitos da Adobe.
pub fn nome_de_efeito(n: &str) -> bool { !n.is_empty() && n.len() <= 40 && n.bytes().all(|b| b.is_ascii_alphanumeric()) && caminho_certo(n) }
fn hash_certo(h: &str) -> bool { h.len() == 64 && h.bytes().all(|b| b.is_ascii_hexdigit()) }

pub fn ler(chave: &str, texto: &[u8], assinatura: &[u8], ultima: u64) -> Result<Lista, String> {
    if !conferir(chave, texto, assinatura) { return Err("A lista de mods não tem a assinatura do PrimeMod. Nada foi mudado".into()); }
    let l: Lista = serde_json::from_slice(texto).map_err(|_| "A lista de mods é de outra versão do app")?;
    if l.tipo != "primemod-lista" { return Err("O arquivo recebido não é a lista de mods".into()); }
    // Uma lista velha, mesmo verdadeira, traria de volta um mod retirado.
    if l.numero < ultima { return Err("A lista recebida é mais antiga que a última. Nada foi mudado".into()); }
    let certa = l.mods.iter().all(|m| id_certo(&m.id) && hash_certo(&m.lacre) && (m.efeito.is_empty() || nome_de_efeito(&m.efeito)))
        && !l.painel.arquivos.is_empty() && l.painel.arquivos.iter().all(|(c, h)| caminho_certo(c) && hash_certo(h))
        && l.app.as_ref().map_or(true, |a| caminho_certo(&a.arquivo) && !a.arquivo.contains('/') && a.arquivo.ends_with(".exe") && hash_certo(&a.sha256));
    if !certa { return Err("A lista de mods tem um nome que não serve".into()); }
    Ok(l)
}

pub struct Lacre { pub versao: String, pub arquivos: BTreeMap<String, String> }

/// O lacre de um mod: os arquivos dele e o SHA-256 de cada um.
pub fn ler_lacre(chave: &str, id: &str, texto: &[u8], assinatura: &[u8]) -> Option<Lacre> {
    if !conferir(chave, texto, assinatura) { return None; }
    let t = std::str::from_utf8(texto).ok()?.strip_prefix("primemod-mod 1\n")?;
    let (mut l, mut dono) = (Lacre { versao: String::new(), arquivos: BTreeMap::new() }, "");
    for (n, v) in t.lines().filter_map(|l| l.split_once('=')) {
        let arquivo = match n {
            "id" => { dono = v; continue }
            "versao" => { l.versao = v.into(); continue }
            "sha256" => "mod.dll",
            _ => match n.strip_prefix("arquivo:") { Some(a) => a, None => continue },
        };
        if !caminho_certo(arquivo) || arquivo.contains('/') || !hash_certo(v) || arquivo.strip_suffix(".aex").is_some_and(|n| !nome_de_efeito(n)) { return None; }
        l.arquivos.insert(arquivo.into(), v.into());
    }
    (dono == id && !l.versao.is_empty() && l.arquivos.contains_key("mod.dll")).then_some(l)
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn nomes_que_saem_da_pasta_nao_servem() {
        for c in ["js/painel.js", "META-INF/signatures.xml", "mimetype", "bin/motor.dll"] { assert!(caminho_certo(c), "{c}"); }
        for c in ["", "../x", "a/../b", "/x", "C:/x", "a\\b", "a//b", "a/", ".oculto", "con", "js/NUL.txt", "com1.js", "fim.", "a b"] { assert!(!caminho_certo(c), "{c}"); }
        assert!(id_certo("premiere-curvas") && !id_certo("../x") && !id_certo("A") && !id_certo("") && !id_certo("1a"));
        assert!(nome_de_efeito("PuppetPrime") && !["", "..", "a/b", "a\\b", "a.b", "a b", "nul"].iter().any(|n| nome_de_efeito(n)));
    }
}

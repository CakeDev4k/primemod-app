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
    /// O que mudou nesta versão, para quem atualiza.
    #[serde(default)] pub mudou: Option<Mudou>,
    /// O nome e o resumo em outros idiomas: idioma -> em português -> traduzido.
    #[serde(default)] pub idiomas: BTreeMap<String, BTreeMap<String, String>>,
}
/// Só texto para a tela: idioma -> frases.
#[derive(Deserialize, Serialize, Clone, Default)]
pub struct Mudou { pub versao: String, pub textos: BTreeMap<String, Vec<String>> }
#[derive(Deserialize, Serialize, Clone)]
pub struct Painel {
    pub versao: String, pub arquivos: BTreeMap<String, String>,
    /// No Mac, o que o painel já traz: lá não há mods para instalar um a um. Só serve para a tela contar.
    #[serde(default)] pub ferramentas: Vec<Ferramenta>,
}
#[derive(Deserialize, Serialize, Clone)]
pub struct Ferramenta { pub nome: String, #[serde(default)] pub idiomas: BTreeMap<String, BTreeMap<String, String>> }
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

/// `mac`: a lista do Mac é outra, com outro nome, e uma não serve no lugar da outra.
pub fn ler(chave: &str, texto: &[u8], assinatura: &[u8], ultima: u64, mac: bool) -> Result<Lista, String> {
    if !conferir(chave, texto, assinatura) { return Err("A lista de mods não tem a assinatura do PrimeMod. Nada foi mudado".into()); }
    let l: Lista = serde_json::from_slice(texto).map_err(|_| "A lista de mods é de outra versão do app")?;
    if l.tipo != if mac { "primemod-lista-mac" } else { "primemod-lista" } { return Err("O arquivo recebido não é a lista de mods".into()); }
    // Uma lista velha, mesmo verdadeira, traria de volta um mod retirado.
    if l.numero < ultima { return Err("A lista recebida é mais antiga que a última. Nada foi mudado".into()); }
    let certa = l.mods.iter().all(|m| id_certo(&m.id) && hash_certo(&m.lacre) && (m.efeito.is_empty() || nome_de_efeito(&m.efeito)))
        && !l.painel.arquivos.is_empty() && l.painel.arquivos.iter().all(|(c, h)| caminho_certo(c) && hash_certo(h))
        && l.app.as_ref().map_or(true, |a| caminho_certo(&a.arquivo) && !a.arquivo.contains('/') && a.arquivo.ends_with(if mac { ".dmg" } else { ".exe" }) && hash_certo(&a.sha256));
    if !certa { return Err("A lista de mods tem um nome que não serve".into()); }
    Ok(l)
}

pub struct Lacre { pub versao: String, pub arquivos: BTreeMap<String, String> }

/// Um efeito que o lacre traz: no Windows é o arquivo `<Nome>.aex`; no Mac, a pasta `<Nome>.plugin`.
pub struct Efeito { pub nome: String, pub arquivos: BTreeMap<String, String> }
pub fn peca(nome: &str, mac: bool) -> String { format!("{nome}.{}", if mac { "plugin" } else { "aex" }) }
impl Lacre {
    pub fn efeitos(&self, mac: bool) -> Vec<Efeito> {
        let mut v: Vec<Efeito> = vec![];
        for (a, h) in &self.arquivos {
            let topo = a.split('/').next().unwrap_or("");
            let Some(nome) = topo.strip_suffix(if mac { ".plugin" } else { ".aex" }) else { continue };
            if v.last().is_none_or(|e| e.nome != nome) { v.push(Efeito { nome: nome.into(), arquivos: BTreeMap::new() }); }
            v.last_mut().unwrap().arquivos.insert(a.clone(), h.clone());
        }
        v
    }
}

/// O lacre de um mod: os arquivos dele e o SHA-256 de cada um. No Mac não há mods em DLL: cada um é um efeito, e o lacre diz
/// `sistema=mac`. O de um sistema não vale no outro.
pub fn ler_lacre(chave: &str, id: &str, texto: &[u8], assinatura: &[u8], mac: bool) -> Option<Lacre> {
    if !conferir(chave, texto, assinatura) { return None; }
    let t = std::str::from_utf8(texto).ok()?.strip_prefix("primemod-mod 1\n")?;
    let (mut l, mut dono, mut sistema) = (Lacre { versao: String::new(), arquivos: BTreeMap::new() }, "", "");
    for (n, v) in t.lines().filter_map(|l| l.split_once('=')) {
        let arquivo = match n {
            "id" => { dono = v; continue }
            "versao" => { l.versao = v.into(); continue }
            "sistema" => { sistema = v; continue }
            "sha256" => "mod.dll",
            _ => match n.strip_prefix("arquivo:") { Some(a) => a, None => continue },
        };
        // Pasta dentro da pasta, só a de um efeito do Mac.
        let certo = match arquivo.split_once('/') {
            Some((topo, resto)) => mac && resto.starts_with("Contents/") && topo.strip_suffix(".plugin").is_some_and(nome_de_efeito),
            None => !mac && arquivo.strip_suffix(".aex").is_none_or(nome_de_efeito),
        };
        if !caminho_certo(arquivo) || !certo || !hash_certo(v) { return None; }
        l.arquivos.insert(arquivo.into(), v.into());
    }
    let completo = if mac {
        let e = l.efeitos(true);
        !e.is_empty() && e.iter().all(|e| e.arquivos.contains_key(&format!("{0}.plugin/Contents/MacOS/{0}", e.nome)) && e.arquivos.contains_key(&format!("{}.plugin/Contents/Info.plist", e.nome)))
    } else { l.arquivos.contains_key("mod.dll") };
    (dono == id && !l.versao.is_empty() && (sistema == "mac") == mac && completo).then_some(l)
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

//! De onde os arquivos vêm: um endereço https, ou uma pasta. O conteúdo é sempre conferido por quem pediu.
//! O app não se identifica nem manda nada de quem usa.
use std::io::Read;
use std::path::PathBuf;
use std::time::Duration;

const MAIOR: u64 = 200 * 1024 * 1024;

pub enum Origem { Nenhuma, Pasta(PathBuf), Rede(String, reqwest::blocking::Client) }

impl Origem {
    pub fn de(t: &str) -> Origem {
        if t.is_empty() { return Origem::Nenhuma; }
        if !t.starts_with("https://") { return Origem::Pasta(t.into()); }
        let c = reqwest::blocking::Client::builder().https_only(true).connect_timeout(Duration::from_secs(10)).timeout(Duration::from_secs(120)).build();
        c.map(|c| Origem::Rede(t.trim_end_matches('/').into(), c)).unwrap_or(Origem::Nenhuma)
    }
    pub fn pegar(&self, nome: &str) -> Result<Vec<u8>, String> {
        let mut b = vec![];
        let limite = MAIOR + 1;
        match self {
            Origem::Nenhuma => return Err("Ainda não há versões publicadas do PrimeMod".into()),
            Origem::Pasta(p) => { std::fs::File::open(p.join(nome)).and_then(|f| f.take(limite).read_to_end(&mut b)).map_err(|_| format!("Não achei {nome}"))?; }
            Origem::Rede(u, c) => {
                let r = c.get(format!("{u}/{nome}")).send().map_err(|_| "Não consegui baixar. Confira a internet e tente de novo".to_string())?;
                if !r.status().is_success() { return Err(format!("O servidor respondeu {} ao pedir {nome}", r.status().as_u16())); }
                r.take(limite).read_to_end(&mut b).map_err(|_| "O download parou no meio. Tente de novo".to_string())?;
            }
        }
        if b.len() as u64 > MAIOR { return Err(format!("{nome} é grande demais")); }
        Ok(b)
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    #[ignore = "precisa de internet"]
    fn rede() {
        let o = Origem::de("https://raw.githubusercontent.com/ramensoftware/windhawk-mods/main/");
        assert!(o.pegar("README.md").unwrap().len() > 100);
        assert!(o.pegar("nao-existe").unwrap_err().contains("404"));
        assert!(Origem::de("https://nao-existe.invalid").pegar("x").unwrap_err().contains("internet"));
        assert!(matches!(Origem::de("http://exemplo.com"), Origem::Pasta(_)), "sem https não vai à rede");
    }
}

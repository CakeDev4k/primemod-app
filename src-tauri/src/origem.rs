//! De onde os arquivos vêm: um endereço https, uma pasta, ou o pacote que veio dentro do instalador. O conteúdo é sempre conferido por quem pediu.
//! O app não se identifica nem manda nada de quem usa.
use std::collections::BTreeMap;
use std::io::Read;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;

const MAIOR: u64 = 200 * 1024 * 1024;
/// O que a lista.json pedida a um endereço ainda vazio responde. Quem já tem outra lista não precisa saber disso.
pub const SEM_VERSOES: &str = "Ainda não há versões publicadas do PrimeMod";

/// Na rede, os arquivos do painel e os de cada mod vão juntos, num `.pacote` só: quem guarda as versões não aceita pastas, e pedir
/// 250 arquivos um a um faria o servidor recusar os últimos. Quem monta é o juntar.mjs do projeto dos mods.
type Junto = BTreeMap<String, Vec<u8>>;
pub struct Rede { url: String, cliente: reqwest::blocking::Client, juntos: Mutex<BTreeMap<String, Arc<Junto>>> }

#[cfg_attr(feature = "ensaio", allow(dead_code))]
pub enum Origem { Nenhuma, Pasta(PathBuf), Embutida(PathBuf), Rede(Rede) }

impl Origem {
    pub fn de(t: &str) -> Origem {
        if t.is_empty() { return Origem::Nenhuma; }
        if !t.starts_with("https://") { return Origem::Pasta(t.into()); }
        // O prazo é do pedido inteiro: numa internet lenta, o instalador do app leva alguns minutos.
        let c = reqwest::blocking::Client::builder().https_only(true).connect_timeout(Duration::from_secs(10)).timeout(Duration::from_secs(600)).build();
        c.map(|c| Origem::Rede(Rede::nova(t, c))).unwrap_or(Origem::Nenhuma)
    }
    pub fn pegar(&self, nome: &str) -> Result<Vec<u8>, String> {
        let mut b = vec![];
        match self {
            Origem::Nenhuma => return Err(SEM_VERSOES.into()),
            Origem::Pasta(p) | Origem::Embutida(p) => { std::fs::File::open(p.join(nome)).and_then(|f| f.take(MAIOR + 1).read_to_end(&mut b)).map_err(|_| format!("Não achei {nome}"))?; }
            Origem::Rede(r) => return r.pegar(nome),
        }
        if b.len() as u64 > MAIOR { return Err(format!("{nome} é grande demais")); }
        Ok(b)
    }
    /// Larga o que foi baixado: a memória volta, e uma nova tentativa baixa de novo em vez de repetir o que não conferiu.
    pub fn soltar(&self) { if let Origem::Rede(r) = self { r.juntos.lock().unwrap_or_else(|e| e.into_inner()).clear(); } }
}

impl Rede {
    fn nova(url: &str, cliente: reqwest::blocking::Client) -> Rede { Rede { url: url.trim_end_matches('/').into(), cliente, juntos: Mutex::default() } }
    fn baixar(&self, nome: &str) -> Result<Vec<u8>, String> {
        let r = self.cliente.get(format!("{}/{nome}", self.url)).send().map_err(|_| "Não consegui baixar. Confira a internet e tente de novo".to_string())?;
        if nome == "lista.json" && r.status().as_u16() == 404 { return Err(SEM_VERSOES.into()); }
        if !r.status().is_success() { return Err(format!("O servidor respondeu {} ao pedir {nome}", r.status().as_u16())); }
        let mut b = vec![];
        r.take(MAIOR + 1).read_to_end(&mut b).map_err(|_| "O download parou no meio. Tente de novo".to_string())?;
        if b.len() as u64 > MAIOR { return Err(format!("{nome} é grande demais")); }
        Ok(b)
    }
    fn pegar(&self, nome: &str) -> Result<Vec<u8>, String> {
        // "painel/js/a.js" está em painel.pacote; "mods/<id>/mod.dll", em <id>.pacote. O resto vem solto.
        let Some((pacote, dentro)) = nome.strip_prefix("mods/").unwrap_or(nome).split_once('/') else { return self.baixar(nome) };
        // A trava fica fechada durante o download: as outras linhas querem o mesmo pacote.
        let mut j = self.juntos.lock().unwrap_or_else(|e| e.into_inner());
        if !j.contains_key(pacote) {
            let f = format!("{pacote}.pacote");
            j.insert(pacote.into(), Arc::new(separar(&self.baixar(&f)?).ok_or_else(|| format!("{f} chegou estragado. Tente de novo"))?));
        }
        let p = j[pacote].clone();
        drop(j);
        p.get(dentro).cloned().ok_or_else(|| format!("Não achei {nome}"))
    }
}

/// gzip de: "primemod-pacote 1", uma linha "<tamanho> <nome>" por arquivo, uma linha vazia, e os arquivos em seguida. Chega sem ter sido
/// conferido: qualquer conta que não feche recusa o pacote inteiro. Os nomes só servem de chave, nunca de caminho.
fn separar(b: &[u8]) -> Option<Junto> {
    let mut t = vec![];
    flate2::read::GzDecoder::new(b).take(MAIOR + 1).read_to_end(&mut t).ok()?;
    if t.len() as u64 > MAIOR { return None; }
    let fim = t.windows(2).position(|w| w == b"\n\n")?;
    let mut linhas = std::str::from_utf8(&t[..fim]).ok()?.split('\n');
    if linhas.next() != Some("primemod-pacote 1") { return None; }
    let (mut j, mut i) = (Junto::new(), fim + 2);
    for l in linhas {
        let (n, nome) = l.split_once(' ')?;
        let ate = i.checked_add(n.parse().ok()?)?;
        if j.insert(nome.into(), t.get(i..ate)?.to_vec()).is_some() { return None; }
        i = ate;
    }
    (i == t.len()).then_some(j)
}

#[cfg(test)]
pub mod testes {
    use super::*;
    use std::io::Write;
    use std::sync::atomic::{AtomicUsize, Ordering};

    fn gz(t: &[u8]) -> Vec<u8> { let mut g = flate2::write::GzEncoder::new(vec![], flate2::Compression::fast()); g.write_all(t).unwrap(); g.finish().unwrap() }

    /// Uma pasta servida em http neste PC, no lugar do site. Devolve a origem e quantos pedidos chegaram.
    pub fn servir(pasta: PathBuf) -> (Origem, Arc<AtomicUsize>) {
        let s = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let (url, n) = (format!("http://{}/versoes", s.local_addr().unwrap()), Arc::new(AtomicUsize::new(0)));
        let conta = n.clone();
        std::thread::spawn(move || for c in s.incoming() {
            let (mut c, mut b) = (c.unwrap(), [0u8; 4096]);
            let k = c.read(&mut b).unwrap_or(0);
            conta.fetch_add(1, Ordering::SeqCst);
            let p = String::from_utf8_lossy(&b[..k]).split(' ').nth(1).unwrap_or("").trim_start_matches("/versoes/").to_string();
            let (st, corpo) = std::fs::read(pasta.join(&p)).map_or(("404 Not Found", vec![]), |b| ("200 OK", b));
            let _ = write!(c, "HTTP/1.1 {st}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", corpo.len());
            let _ = c.write_all(&corpo);
        });
        (Origem::Rede(Rede::nova(&url, reqwest::blocking::Client::new())), n)
    }

    #[test]
    fn um_pacote_serve_varios_arquivos_com_um_pedido_so() {
        let d = tempfile::tempdir().unwrap();
        std::fs::write(d.path().join("painel.pacote"), gz(b"primemod-pacote 1\n3 js/a.js\n0 vazio\n2 b\n\nabcde")).unwrap();
        std::fs::write(d.path().join("premiere-x.pacote"), gz(b"primemod-pacote 1\n1 mod.dll\n\nz")).unwrap();
        let (o, n) = servir(d.path().into());
        assert_eq!(o.pegar("painel/js/a.js").unwrap(), b"abc");
        assert_eq!(o.pegar("painel/b").unwrap(), b"de");
        assert_eq!(o.pegar("painel/vazio").unwrap(), b"");
        assert_eq!(n.load(Ordering::SeqCst), 1);
        assert_eq!(o.pegar("mods/premiere-x/mod.dll").unwrap(), b"z");
        assert!(o.pegar("mods/premiere-x/nada").unwrap_err().contains("Não achei"));
        assert_eq!(n.load(Ordering::SeqCst), 2);
        o.soltar();
        o.pegar("painel/b").unwrap();
        assert_eq!(n.load(Ordering::SeqCst), 3);
        assert_eq!(o.pegar("lista.json").unwrap_err(), SEM_VERSOES);
        assert!(o.pegar("outro.exe").unwrap_err().contains("404"));
    }
    #[test]
    fn pacote_que_nao_fecha_a_conta_nao_serve() {
        assert!(separar(&gz(b"primemod-pacote 1\n1 a\n\nx")).is_some());
        for t in [&b"primemod-pacote 1\n2 a\n\nx"[..], b"primemod-pacote 1\n1 a\n\nxy", b"primemod-pacote 2\n1 a\n\nx", b"primemod-pacote 1\n1 a\n1 a\n\nxy", b"primemod-pacote 1\n-1 a\n\nx",
            b"primemod-pacote 1\n18446744073709551615 a\n\nx", b"primemod-pacote 1\na\n\nx", b"primemod-pacote 1\n1 a\nx", b""] { assert!(separar(&gz(t)).is_none(), "{}", String::from_utf8_lossy(t)); }
        assert!(separar(b"isto nao e gzip").is_none());
        let inteiro = gz(b"primemod-pacote 1\n1 a\n\nx");
        assert!(separar(&inteiro[..inteiro.len() - 6]).is_none(), "cortado no meio");
    }
    #[test]
    #[ignore = "precisa de internet"]
    fn rede() {
        let o = Origem::de("https://raw.githubusercontent.com/ramensoftware/windhawk-mods/main/");
        assert!(o.pegar("README.md").unwrap().len() > 100);
        assert!(o.pegar("nao-existe").unwrap_err().contains("404"));
        // O mesmo caminho das nossas versões: o GitHub manda para a mais nova, e de lá para onde o arquivo está.
        assert!(Origem::de("https://github.com/jqlang/jq/releases/latest/download").pegar("sha256sum.txt").unwrap().len() > 100);
        assert!(Origem::de("https://nao-existe.invalid").pegar("x").unwrap_err().contains("internet"));
        assert!(matches!(Origem::de("http://exemplo.com"), Origem::Pasta(_)), "sem https não vai à rede");
    }
}

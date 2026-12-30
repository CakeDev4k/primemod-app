//! Instalar, atualizar, voltar e remover. Sem nada de tela, para dar para testar numa pasta qualquer.
use crate::assinatura::sha256;
use crate::efeito;
use crate::lista::{self, Lacre, Lista, Painel};
use crate::origem::Origem;
use crate::troca::{apagar, e_link, Troca};
use serde::Serialize;
use std::collections::BTreeMap;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

pub const PAINEL: &str = "com.threshold.modspremiere";
const ABERTO: &str = "Feche o Premiere e tente de novo. Nada foi mudado";
type Aviso<'a> = &'a (dyn Fn(usize, usize) + Sync);

pub struct Nucleo {
    pub cep: PathBuf,    // %APPDATA%\Adobe\CEP\extensions
    pub local: PathBuf,  // %LOCALAPPDATA%\ThresholdMods, onde o motor lê os instalados
    pub remoto: PathBuf, // %APPDATA%\ThresholdMods: no mesmo disco da pasta do painel, para a troca ser só um renomear
    pub chave: String,
    pub origem: Origem,
    pub aberto: fn() -> bool,
    pub premiere: Option<[u32; 3]>,
    pub efeitos: PathBuf, // a pasta de efeitos da Adobe, que só muda com a permissão de administrador
    pub elevar: fn(&Nucleo, &[PathBuf], &[String]) -> Result<(), String>,
}

#[derive(Serialize, Default, Clone, PartialEq, Debug)]
pub struct Item { pub versao: String, pub situacao: &'static str, pub anterior: String }
#[derive(Serialize)]
pub struct Linha { pub item: Item, pub id: String, pub nome: String, pub resumo: String, pub autor: String, pub grupo: String, pub icone: String, pub nova: String, pub premiere: &'static str, pub efeito: String }
#[derive(Serialize)]
pub struct Estado { pub painel: Item, pub painel_novo: String, pub mods: Vec<Linha>, pub premiere: String, pub aberto: bool, pub recado: String, pub app: String }

fn gravar(f: &Path, b: &[u8]) -> Result<(), String> {
    let r = (|| { std::fs::create_dir_all(f.parent().unwrap_or(f))?; let mut a = std::fs::File::create(f)?; a.write_all(b)?; a.sync_all() })();
    r.map_err(|e| format!("Não consegui gravar {}: {e}", f.display()))
}

/// Todos os arquivos da pasta, com "/" entre as partes.
fn arquivos(p: &Path) -> Vec<String> {
    let mut v = vec![];
    let mut fila = vec![(p.to_path_buf(), String::new())];
    while let Some((d, pre)) = fila.pop() {
        for f in std::fs::read_dir(d).into_iter().flatten().flatten() {
            let n = pre.clone() + &f.file_name().to_string_lossy();
            if f.path().is_dir() { fila.push((f.path(), n + "/")); } else { v.push(n); }
        }
    }
    v
}
fn iguais(pasta: &Path, certos: &BTreeMap<String, String>, fora: &[&str]) -> bool {
    let tem = arquivos(pasta);
    tem.iter().all(|f| certos.contains_key(f) || fora.contains(&f.as_str())) && certos.iter().all(|(f, h)| std::fs::read(pasta.join(f)).is_ok_and(|b| sha256(&b) == *h))
}

impl Nucleo {
    fn troca(&self, id: Option<&str>) -> Troca {
        let (base, nome, atual) = match id {
            Some(id) => (&self.local, id, self.local.join("instalados").join(id)),
            None => (&self.remoto, "painel", self.cep.join(PAINEL)),
        };
        let em = |p: &str| base.join("trocas").join(p).join(nome);
        Troca { atual, guardado: em("guardado"), preparo: em("preparo"), lixo: em("lixo"), estragado: em("estragado") }
    }
    fn app(&self, nome: &str) -> PathBuf { self.local.join("app").join(nome) }

    /// Um app de cada vez. O Windows solta a trava sozinho se o app cair.
    fn trava(&self) -> Result<std::fs::File, String> {
        use std::os::windows::fs::OpenOptionsExt;
        let f = self.app("trava");
        std::fs::create_dir_all(f.parent().unwrap()).map_err(|e| e.to_string())?;
        std::fs::OpenOptions::new().create(true).truncate(false).write(true).share_mode(0).open(f).map_err(|_| "O PrimeMod já está trabalhando em outra janela".into())
    }

    // ------------------------------------------------------------ o que há

    fn guardada(&self) -> Option<Lista> { lista::ler(&self.chave, &std::fs::read(self.app("lista.json")).ok()?, &std::fs::read(self.app("lista.assinatura")).ok()?, 0).ok() }

    /// A lista nova, se deu; senão a última que valeu, com o motivo.
    pub fn lista(&self, buscar: bool) -> (Option<Lista>, String) {
        let velha = self.guardada();
        if !buscar { return (velha, String::new()); }
        let ultima = std::fs::read_to_string(self.app("ultima")).ok().and_then(|t| t.trim().parse().ok()).unwrap_or(0).max(velha.as_ref().map_or(0, |l| l.numero));
        let nova = self.origem.pegar("lista.json").and_then(|t| Ok((self.origem.pegar("lista.assinatura")?, t)));
        match nova.and_then(|(s, t)| Ok((lista::ler(&self.chave, &t, &s, ultima)?, s, t))) {
            Ok((l, s, t)) => {
                let r = gravar(&self.app("lista.json"), &t).and_then(|_| gravar(&self.app("lista.assinatura"), &s)).and_then(|_| gravar(&self.app("ultima"), l.numero.to_string().as_bytes()));
                (Some(l), r.err().unwrap_or_default())
            }
            Err(e) => (velha, e),
        }
    }

    fn lacre(&self, pasta: &Path, id: &str) -> Option<Lacre> {
        lista::ler_lacre(&self.chave, id, &std::fs::read(pasta.join("lacre.txt")).ok()?, &std::fs::read(pasta.join("lacre.assinatura")).ok()?)
    }
    fn mod_inteiro(&self, pasta: &Path, id: &str) -> Option<String> {
        let l = self.lacre(pasta, id)?;
        iguais(pasta, &l.arquivos, &["lacre.txt", "lacre.assinatura"]).then_some(l.versao)
    }
    /// Os efeitos que o mod desta pasta traz, com o SHA-256.
    fn efeitos_de(&self, pasta: &Path, id: &str) -> Vec<(String, String)> { self.lacre(pasta, id).map(|l| efeito::do_lacre(&l).map(|(n, h)| (n.into(), h.into())).collect()).unwrap_or_default() }
    fn efeitos_certos(&self, pasta: &Path, id: &str) -> bool { self.efeitos_de(pasta, id).iter().all(|(n, h)| efeito::igual(&self.efeitos, n, h)) }
    /// Os que estão na pasta da Adobe por causa deste mod. Com o lacre estragado, o nome vem da lista.
    fn efeitos_postos(&self, id: &str) -> Vec<String> {
        let mut v: Vec<_> = self.efeitos_de(&self.troca(Some(id)).atual, id).into_iter().map(|e| e.0).collect();
        v.extend(self.guardada().and_then(|l| l.mods.into_iter().find(|m| m.id == id)).map(|m| m.efeito).filter(|e| !e.is_empty()));
        v.sort(); v.dedup();
        v.retain(|n| efeito::posto(&self.efeitos, n));
        v
    }
    fn versao_painel(pasta: &Path) -> Option<String> {
        let t = std::fs::read_to_string(pasta.join("CSXS/manifest.xml")).ok()?;
        Some(t.split_once("ExtensionBundleVersion=\"")?.1.split_once('"')?.0.to_string())
    }
    fn item(&self, id: Option<&str>) -> Item {
        let t = self.troca(id);
        let versao = |p: &Path| match id { Some(id) => self.mod_inteiro(p, id), None => Self::versao_painel(p) }.unwrap_or_default();
        if !t.atual.exists() { return Item { situacao: "ausente", ..Default::default() }; }
        if e_link(&t.atual) { return Item { versao: Self::versao_painel(&t.atual).unwrap_or_default(), situacao: "desenvolvimento", ..Default::default() }; }
        let v = versao(&t.atual);
        // Um arquivo a mais ou a menos no painel, e o Premiere o abre vazio.
        let certo = id.is_some_and(|id| self.efeitos_certos(&t.atual, id)) || id.is_none() && std::fs::read(self.app("painel.json")).ok().and_then(|b| serde_json::from_slice::<Painel>(&b).ok()).map_or(true, |p| p.versao != v || iguais(&t.atual, &p.arquivos, &[]));
        Item { situacao: if v.is_empty() || !certo { "estragado" } else { "ok" }, versao: v, anterior: versao(&t.guardado) }
    }
    fn instalados(&self) -> Vec<String> {
        let mut v: Vec<_> = std::fs::read_dir(self.local.join("instalados")).into_iter().flatten().flatten().filter(|d| d.path().is_dir()).map(|d| d.file_name().to_string_lossy().into_owned()).filter(|n| lista::id_certo(n)).collect();
        v.sort();
        v
    }

    pub fn estado(&self, l: Option<&Lista>, recado: String) -> Estado {
        let passou = |nova: &str, i: &Item| match i.situacao { "ausente" | "estragado" => true, "ok" => lista::versao(nova) > lista::versao(&i.versao), _ => false };
        let mut mods: Vec<Linha> = l.map(|l| &l.mods[..]).unwrap_or_default().iter().map(|m| {
            let item = self.item(Some(&m.id));
            Linha { nova: if passou(&m.versao, &item) { m.versao.clone() } else { String::new() }, item, id: m.id.clone(), nome: m.nome.clone(), resumo: m.resumo.clone(), autor: m.autor.clone(), grupo: m.grupo.clone(), icone: m.icone.clone(), premiere: self.serve(&m.premiere), efeito: m.efeito.clone() }
        }).collect();
        // Instalado e fora da lista: foi retirado, ou não há internet na primeira vez.
        for id in self.instalados() {
            if mods.iter().any(|m| m.id == id) { continue; }
            let efeito = self.efeitos_postos(&id).join(", ");
            mods.push(Linha { efeito, item: self.item(Some(&id)), nome: id.clone(), id, resumo: if l.is_some() { "Saiu da lista de mods".into() } else { String::new() }, autor: String::new(), grupo: String::new(), icone: String::new(), nova: String::new(), premiere: "" });
        }
        let painel = self.item(None);
        let app = l.and_then(|l| l.app.as_ref()).filter(|a| lista::versao(&a.versao) > lista::versao(env!("CARGO_PKG_VERSION"))).map(|a| a.versao.clone()).unwrap_or_default();
        Estado { painel_novo: l.filter(|l| passou(&l.painel.versao, &painel)).map(|l| l.painel.versao.clone()).unwrap_or_default(), painel, mods, premiere: self.premiere.map(|v| format!("{}.{}.{}", v[0], v[1], v[2])).unwrap_or_default(), aberto: (self.aberto)(), recado, app }
    }
    /// A mesma conta do motor: "27.0" inclui 27.0.1.
    fn serve(&self, f: &lista::Faixa) -> &'static str {
        let Some(v) = self.premiere else { return "" };
        let p = |t: &Option<String>| t.as_deref().map(lista::versao).unwrap_or_default();
        let (de, ate) = (p(&f.de), p(&f.ate));
        let dentro = v[..de.len().min(3)] >= de[..de.len().min(3)] && v[..ate.len().min(3)] <= ate[..ate.len().min(3)];
        if dentro { "" } else if f.firme { "nao" } else { "testar" }
    }

    // ------------------------------------------------------------ mudar

    /// Ao abrir o app e antes de cada mudança: termina ou desfaz o que ficou no meio.
    pub fn recuperar(&self) -> Result<(), String> {
        let _t = self.trava()?;
        if (self.aberto)() { return Ok(()); }
        self.recuperar_tudo()
    }
    fn recuperar_tudo(&self) -> Result<(), String> {
        let mut ids = self.instalados();
        for p in ["guardado", "preparo", "lixo", "estragado"] {
            ids.extend(std::fs::read_dir(self.local.join("trocas").join(p)).into_iter().flatten().flatten().map(|d| d.file_name().to_string_lossy().into_owned()).filter(|n| lista::id_certo(n)));
        }
        ids.sort(); ids.dedup();
        for id in ids { self.troca(Some(&id)).recuperar()?; }
        self.troca(None).recuperar()
    }

    /// Baixa e confere tudo antes de a primeira pasta sair do lugar.
    fn preparar(&self, pasta: &Path, de: &str, certos: &BTreeMap<String, String>, feito: &AtomicUsize, avisa: &(dyn Fn(usize) + Sync)) -> Result<(), String> {
        let fila = Mutex::new(certos.iter());
        let erro = Mutex::new(None);
        std::thread::scope(|s| for _ in 0..6 {
            s.spawn(|| loop {
                if erro.lock().unwrap().is_some() { return; }
                let Some((nome, h)) = fila.lock().unwrap().next() else { return };
                let r = self.origem.pegar(&format!("{de}/{nome}")).and_then(|b| if sha256(&b) == *h { gravar(&pasta.join(nome), &b) } else { Err(format!("{nome} chegou diferente do que a lista diz. Nada foi mudado")) });
                if let Err(e) = r { erro.lock().unwrap().get_or_insert(e); return; }
                avisa(feito.fetch_add(1, Ordering::SeqCst) + 1);
            });
        });
        erro.into_inner().unwrap().map_or(Ok(()), Err)
    }

    /// `ids` vazio com `painel`: só o painel. Um mod sem o painel não serve para nada, então o painel vai junto.
    pub fn instalar(&self, ids: &[String], painel: bool, avisa: Aviso) -> Result<(), String> {
        let _t = self.trava()?;
        if (self.aberto)() { return Err(ABERTO.into()); }
        self.recuperar_tudo()?;
        let l = self.guardada().ok_or("Ainda não tenho a lista de mods. Confira a internet")?;
        let p = self.troca(None);
        let (tem, com_painel) = (self.item(None), painel || !p.atual.exists());
        if com_painel {
            p.livre()?;
            if !l.painel.arquivos.contains_key("META-INF/signatures.xml") { return Err("Esta versão do painel não tem a assinatura que o Premiere exige".into()); }
        }
        let mut fazer = vec![];
        let mut total = if com_painel { l.painel.arquivos.len() } else { 0 };
        for id in ids {
            let m = l.mods.iter().find(|m| m.id == *id).ok_or_else(|| format!("{id} não está na lista de mods"))?;
            let (t, s) = (self.origem.pegar(&format!("mods/{id}/lacre.txt"))?, self.origem.pegar(&format!("mods/{id}/lacre.assinatura"))?);
            let lacre = Some(()).filter(|_| sha256(&t) == m.lacre).and_then(|_| lista::ler_lacre(&self.chave, id, &t, &s)).filter(|x| x.versao == m.versao)
                .ok_or_else(|| format!("{} chegou diferente do que a lista diz. Tente de novo daqui a pouco", m.nome))?;
            total += lacre.arquivos.len();
            fazer.push((id, lacre, t, s));
        }
        let (feito, mut faltou) = (AtomicUsize::new(0), String::new());
        let conta = |n: usize| avisa(n, total);
        avisa(0, total);
        let r = (|| {
            if com_painel { self.preparar(&p.preparo, "painel", &l.painel.arquivos, &feito, &conta)?; }
            for (id, lacre, t, s) in &fazer {
                let d = self.troca(Some(id)).preparo;
                self.preparar(&d, &format!("mods/{id}"), &lacre.arquivos, &feito, &conta)?;
                gravar(&d.join("lacre.txt"), t)?;
                gravar(&d.join("lacre.assinatura"), s)?;
            }
            // O download pode ter levado minutos.
            if (self.aberto)() { return Err(ABERTO.to_string()); }
            // O efeito entra antes do mod: se a pessoa recusa a permissão, o mod dele fica como estava e o resto segue.
            let quer: Vec<PathBuf> = fazer.iter().map(|(id, ..)| (self.troca(Some(id)).preparo, *id)).filter(|(p, id)| !self.efeitos_certos(p, id)).map(|(p, _)| p).collect();
            if !quer.is_empty() {
                if let Err(e) = (self.elevar)(self, &quer, &[]) {
                    let nomes: Vec<_> = l.mods.iter().filter(|m| quer.iter().any(|p| p.ends_with(&m.id))).map(|m| m.nome.as_str()).collect();
                    fazer.retain(|(id, ..)| !quer.iter().any(|p| p.ends_with(id)));
                    faltou = if fazer.is_empty() && !com_painel { format!("{e}. Nada foi mudado") } else { format!("{e}. Ficou de fora: {}. O resto entrou", nomes.join(", ")) };
                    for p in &quer { apagar(p)?; }
                }
                // A pergunta do Windows pode ter ficado minutos na tela.
                if (self.aberto)() { return Err(ABERTO.to_string()); }
            }
            if com_painel {
                // A mesma versão de novo é conserto: a pasta de agora não vale como volta.
                p.por(tem.situacao == "estragado" || tem.versao == l.painel.versao)?;
                gravar(&self.app("painel.json"), &serde_json::to_vec(&l.painel).unwrap_or_default())?;
            }
            // Só o efeito faltando não é o mod estragado: a versão de agora ainda vale como volta.
            for (id, lacre, ..) in &fazer { let t = self.troca(Some(id)); let v = self.mod_inteiro(&t.atual, id); t.por(t.atual.exists() && v.is_none_or(|v| v == lacre.versao))?; }
            Ok(())
        })();
        if r.is_err() { let _ = self.recuperar_tudo(); }
        r.and(if faltou.is_empty() { Ok(()) } else { Err(faltou) })
    }

    pub fn voltar(&self, id: Option<&str>) -> Result<(), String> {
        let _t = self.trava()?;
        if (self.aberto)() { return Err(ABERTO.into()); }
        self.recuperar_tudo()?;
        let t = self.troca(self.certo(id)?);
        if id.is_some_and(|id| self.mod_inteiro(&t.guardado, id).is_none()) { return Err("A versão anterior guardada não está inteira".into()); }
        t.pode_voltar()?;
        if let Some(id) = id {
            let vem = self.efeitos_de(&t.guardado, id);
            let sai: Vec<_> = self.efeitos_postos(id).into_iter().filter(|n| !vem.iter().any(|v| v.0 == *n)).collect();
            let por = if self.efeitos_certos(&t.guardado, id) { vec![] } else { vec![t.guardado.clone()] };
            self.com_efeito(&por, &sai)?;
        }
        t.voltar()
    }
    pub fn remover(&self, id: &str) -> Result<(), String> {
        let _t = self.trava()?;
        if (self.aberto)() { return Err(ABERTO.into()); }
        self.recuperar_tudo()?;
        let t = self.troca(self.certo(Some(id))?);
        t.livre()?;
        self.com_efeito(&[], &self.efeitos_postos(id))?;
        t.remover()
    }
    /// Antes de mudar o mod: sem a permissão, ele e o efeito ficam como estavam.
    fn com_efeito(&self, por: &[PathBuf], tirar: &[String]) -> Result<(), String> {
        if por.is_empty() && tirar.is_empty() { return Ok(()); }
        (self.elevar)(self, por, tirar).map_err(|e| format!("{e}. Nada foi mudado"))?;
        if (self.aberto)() { Err("O Premiere foi aberto no meio. Feche e tente de novo".into()) } else { Ok(()) }
    }
    fn certo<'a>(&self, id: Option<&'a str>) -> Result<Option<&'a str>, String> { if id.map_or(true, lista::id_certo) { Ok(id) } else { Err("Nome de mod inválido".into()) } }

    /// Só o que é do PrimeMod, pelo nome. As escolhas da pessoa ficam no registro e quem chama decide.
    pub fn remover_tudo(&self) -> Result<(), String> {
        let trava = self.trava()?;
        if (self.aberto)() { return Err(ABERTO.into()); }
        self.troca(None).livre()?;
        self.recuperar_tudo()?;
        let sai: Vec<_> = self.instalados().iter().flat_map(|id| self.efeitos_postos(id)).collect();
        self.com_efeito(&[], &sai)?;
        for id in self.instalados() { self.troca(Some(&id)).remover()?; }
        self.troca(None).remover()?;
        for p in ["instalados", "trocas", "exec", "pedidos", "sessoes"] { apagar(&self.local.join(p))?; }
        for p in ["trocas", "parenting"] { apagar(&self.remoto.join(p))?; }
        for f in ["log.txt", "quedas.json", "faixas.txt"] { let _ = std::fs::remove_file(self.local.join(f)); }
        drop(trava);
        apagar(&self.local.join("app"))?;
        // Só saem se ficaram vazias.
        for p in [&self.local, &self.remoto] { let _ = std::fs::remove_dir(p); }
        Ok(())
    }

    /// O instalador do próprio app, já conferido. Quem chama abre e sai.
    pub fn app_novo(&self) -> Result<PathBuf, String> {
        let a = self.guardada().and_then(|l| l.app).ok_or("Não há versão nova do app")?;
        let b = self.origem.pegar(&a.arquivo)?;
        if sha256(&b) != a.sha256 { return Err("O instalador chegou diferente do que a lista diz. Nada foi mudado".into()); }
        let f = self.app("PrimeMod-instalador.exe");
        gravar(&f, &b)?;
        Ok(f)
    }
}

#[cfg(test)]
#[path = "nucleo_testes.rs"]
mod testes;

//! Instalar, atualizar, voltar e remover. Sem nada de tela, para dar para testar numa pasta qualquer.
use crate::assinatura::sha256;
use crate::efeito;
use crate::lista::{self, Efeito, Ferramenta, Lacre, Lista, Painel};
use crate::origem::{Origem, SEM_VERSOES};
use crate::troca::{apagar, e_link, Troca};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

pub const PAINEL: &str = "com.threshold.modspremiere";
const ABERTO: &str = "Feche o Premiere e tente de novo. Nada foi mudado";
const CHEIO: &str = "O disco está cheio. Libere espaço e tente de novo";
const MODO: &str = "depuracao.json"; // como o modo estava antes de o app ligar
const ASSINATURA: &str = "META-INF/signatures.xml";
type Aviso<'a> = &'a (dyn Fn(usize, usize) + Sync);

pub struct Nucleo {
    pub cep: PathBuf,    // %APPDATA%\Adobe\CEP\extensions, ou ~/Library/Application Support/Adobe/CEP/extensions
    pub local: PathBuf,  // %LOCALAPPDATA%\ThresholdMods, onde o motor lê os instalados
    pub remoto: PathBuf, // %APPDATA%\ThresholdMods: no mesmo disco da pasta do painel, para a troca ser só um renomear
    pub chave: String,
    pub origens: Vec<Origem>, // a primeira que tiver o arquivo certo serve
    pub aberto: fn() -> bool,
    pub premieres: Vec<[u32; 3]>, // da versão mais velha para a mais nova
    pub efeitos: PathBuf, // a pasta de efeitos da Adobe, que só muda com a permissão de administrador
    pub elevar: fn(&Nucleo, &[PathBuf], &[String]) -> Result<(), String>,
    pub mac: bool,
    /// Liga o modo que aceita um painel sem assinatura, ou o devolve como estava, pelo que ficou anotado no arquivo.
    /// Sem isto, painel sem assinatura não entra: é assim no Windows, porque o modo vale para qualquer extensão do PC.
    pub depurar: Option<fn(bool, &Path) -> Result<(), String>>,
}

#[derive(Serialize, Default, Clone, PartialEq, Debug)]
pub struct Item { pub versao: String, pub situacao: &'static str, pub anterior: String }
#[derive(Serialize)]
pub struct Linha { pub item: Item, pub id: String, pub nome: String, pub resumo: String, pub autor: String, pub grupo: String, pub icone: String, pub nova: String, pub premiere: &'static str, pub fora: String, pub efeito: String, pub mudou: Option<lista::Mudou>, pub idiomas: BTreeMap<String, BTreeMap<String, String>> }
#[derive(Serialize)]
pub struct Estado { pub painel: Item, pub painel_novo: String, pub mods: Vec<Linha>, pub premiere: String, pub premieres: Vec<String>, pub aberto: bool, pub recado: String, pub app: String, pub sistema: &'static str, pub modo: bool, pub ferramentas: Vec<Ferramenta> }

/// O que a atualização sozinha fez, em `app/atualizado.json`: o painel conta na próxima vez que o Premiere abrir (js/avisos.js de lá).
#[derive(Serialize, Deserialize, Default, Clone, PartialEq, Debug)]
#[serde(default)]
pub struct Atualizado {
    pub mods: Vec<Mudou>, pub painel: String,
    /// Ficaram na versão velha porque trazem um efeito, e a pasta da Adobe pede a permissão de administrador: só com a pessoa na frente.
    pub faltam: Vec<Mudou>,
    /// A versão nova do próprio app, que se troca pela janela dele.
    pub app: String,
    /// O aviso que a pessoa já fechou no painel. Quem escreve é ele; aqui só não se perde.
    pub dispensado: String,
}
#[derive(Serialize, Deserialize, Default, Clone, PartialEq, Debug)]
#[serde(default)]
pub struct Mudou { pub id: String, pub de: String, pub para: String }
fn curta(v: &[u32; 3]) -> String { format!("{}.{}", v[0], v[1]) }
fn inteira(v: &[u32; 3]) -> String { format!("{}.{}.{}", v[0], v[1], v[2]) }

fn gravar(f: &Path, b: &[u8]) -> Result<(), String> {
    let r = (|| { std::fs::create_dir_all(f.parent().unwrap_or(f))?; let mut a = std::fs::File::create(f)?; a.write_all(b)?; a.sync_all() })();
    r.map_err(|e| if e.kind() == std::io::ErrorKind::StorageFull { CHEIO.into() } else { format!("Não consegui gravar {}: {e}", f.display()) })
}

/// Todos os arquivos da pasta, com "/" entre as partes.
pub fn arquivos(p: &Path) -> Vec<String> {
    let mut v = vec![];
    let mut fila = vec![(p.to_path_buf(), String::new())];
    while let Some((d, pre)) = fila.pop() {
        for f in std::fs::read_dir(d).into_iter().flatten().flatten() {
            let n = pre.clone() + &f.file_name().to_string_lossy();
            // O Finder deixa um .DS_Store em toda pasta que a pessoa abre.
            if f.path().is_dir() { fila.push((f.path(), n + "/")); } else if f.file_name() != ".DS_Store" { v.push(n); }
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

    /// Um app de cada vez. O sistema solta a trava sozinho se o app cair.
    fn trava(&self) -> Result<std::fs::File, String> { self.travar("trava")?.ok_or_else(|| "O PrimeMod já está trabalhando em outra janela".into()) }
    /// None: outro programa está com ela.
    fn travar(&self, nome: &str) -> Result<Option<std::fs::File>, String> {
        let f = self.app(nome);
        std::fs::create_dir_all(f.parent().unwrap()).map_err(|e| if e.kind() == std::io::ErrorKind::StorageFull { CHEIO.to_string() } else { format!("Não consegui criar a pasta: {e}") })?;
        let mut o = std::fs::OpenOptions::new();
        o.create(true).truncate(false).write(true);
        #[cfg(windows)]
        std::os::windows::fs::OpenOptionsExt::share_mode(&mut o, 0);
        let f = o.open(f).ok();
        #[cfg(unix)]
        let f = f.filter(|f| f.try_lock().is_ok());
        Ok(f)
    }

    // ------------------------------------------------------------ o que há

    fn guardada(&self) -> Option<Lista> { lista::ler(&self.chave, &std::fs::read(self.app("lista.json")).ok()?, &std::fs::read(self.app("lista.assinatura")).ok()?, 0, self.mac).ok() }

    /// A lista nova, se deu; senão a última que valeu, com o motivo.
    pub fn lista(&self, buscar: bool) -> (Option<Lista>, String) {
        let velha = self.guardada();
        if !buscar { return (velha, String::new()); }
        let ultima = std::fs::read_to_string(self.app("ultima")).ok().and_then(|t| t.trim().parse().ok()).unwrap_or(0).max(velha.as_ref().map_or(0, |l| l.numero));
        let (mut nova, mut erro) = (None::<(Lista, Vec<u8>, Vec<u8>)>, String::new());
        for o in &self.origens {
            let r = o.pegar("lista.json").and_then(|t| { let s = o.pegar("lista.assinatura")?; Ok((lista::ler(&self.chave, &t, &s, ultima, self.mac)?, s, t)) });
            match r {
                Ok(l) => if nova.as_ref().is_none_or(|n| n.0.numero < l.0.numero) { nova = Some(l); },
                // A que veio com o instalador envelhece quando os mods se atualizam pela internet: é o normal, e não um erro.
                Err(_) if matches!(o, Origem::Embutida(_)) && velha.is_some() => {}
                Err(e) => if erro.is_empty() { erro = e; },
            }
        }
        let Some((l, s, t)) = nova else { return (velha, erro) };
        let r = gravar(&self.app("lista.json"), &t).and_then(|_| gravar(&self.app("lista.assinatura"), &s)).and_then(|_| gravar(&self.app("ultima"), l.numero.to_string().as_bytes()));
        // Com a lista do instalador na mão, um endereço que ainda não tem nada não é problema de ninguém.
        (Some(l), r.err().unwrap_or(if erro == SEM_VERSOES { String::new() } else { erro }))
    }
    /// O arquivo, da primeira origem em que ele é o esperado. `serve` diz se é, e devolve o que interessa dele.
    fn pegar<T>(&self, nome: &str, trocado: &str, serve: impl Fn(&Origem, Vec<u8>) -> Option<T>) -> Result<T, String> {
        let mut erro = String::new();
        for o in &self.origens {
            match o.pegar(nome) { Ok(b) => if let Some(t) = serve(o, b) { return Ok(t); }, Err(e) => erro = e }
        }
        Err(if erro.is_empty() { trocado.into() } else { erro })
    }

    fn lacre(&self, pasta: &Path, id: &str) -> Option<Lacre> {
        lista::ler_lacre(&self.chave, id, &std::fs::read(pasta.join("lacre.txt")).ok()?, &std::fs::read(pasta.join("lacre.assinatura")).ok()?, self.mac)
    }
    fn mod_inteiro(&self, pasta: &Path, id: &str) -> Option<String> {
        let l = self.lacre(pasta, id)?;
        iguais(pasta, &l.arquivos, &["lacre.txt", "lacre.assinatura"]).then_some(l.versao)
    }
    /// Os efeitos que o mod desta pasta traz.
    fn efeitos_de(&self, pasta: &Path, id: &str) -> Vec<Efeito> { self.lacre(pasta, id).map(|l| l.efeitos(self.mac)).unwrap_or_default() }
    fn efeitos_certos(&self, pasta: &Path, id: &str) -> bool { self.efeitos_de(pasta, id).iter().all(|e| efeito::igual(&self.efeitos, e, self.mac)) }
    /// Os que estão na pasta da Adobe por causa deste mod. Com o lacre estragado, o nome vem da lista.
    fn efeitos_postos(&self, id: &str) -> Vec<String> {
        let mut v: Vec<_> = self.efeitos_de(&self.troca(Some(id)).atual, id).into_iter().map(|e| e.nome).collect();
        v.extend(self.guardada().and_then(|l| l.mods.into_iter().find(|m| m.id == id)).map(|m| m.efeito).filter(|e| !e.is_empty()));
        v.sort(); v.dedup();
        v.retain(|n| efeito::posto(&self.efeitos, n, self.mac));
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
    pub fn instalados(&self) -> Vec<String> {
        let mut v: Vec<_> = std::fs::read_dir(self.local.join("instalados")).into_iter().flatten().flatten().filter(|d| d.path().is_dir()).map(|d| d.file_name().to_string_lossy().into_owned()).filter(|n| lista::id_certo(n)).collect();
        v.sort();
        v
    }

    /// Há painel ou mod posto por este app? Pasta de desenvolvimento não conta.
    pub fn tem_algo(&self) -> bool { !self.instalados().is_empty() || matches!(self.item(None).situacao, "ok" | "estragado") }
    pub fn estado(&self, l: Option<&Lista>, recado: String) -> Estado {
        let passou = |nova: &str, i: &Item| match i.situacao { "ausente" | "estragado" => true, "ok" => lista::versao(nova) > lista::versao(&i.versao), _ => false };
        let mut mods: Vec<Linha> = l.map(|l| &l.mods[..]).unwrap_or_default().iter().map(|m| {
            let item = self.item(Some(&m.id));
            let (premiere, fora) = self.serve(&m.premiere);
            Linha { fora, nova: if passou(&m.versao, &item) { m.versao.clone() } else { String::new() }, item, id: m.id.clone(), nome: m.nome.clone(), resumo: m.resumo.clone(), autor: m.autor.clone(), grupo: m.grupo.clone(), icone: m.icone.clone(), premiere, idiomas: m.idiomas.clone(), efeito: m.efeito.clone(), mudou: m.mudou.clone() }
        }).collect();
        // Instalado e fora da lista: foi retirado, ou não há internet na primeira vez.
        for id in self.instalados() {
            if mods.iter().any(|m| m.id == id) { continue; }
            let efeito = self.efeitos_postos(&id).join(", ");
            mods.push(Linha { efeito, item: self.item(Some(&id)), nome: id.clone(), id, resumo: if l.is_some() { "Saiu da lista de mods".into() } else { String::new() }, autor: String::new(), grupo: String::new(), icone: String::new(), nova: String::new(), premiere: "", fora: String::new(), mudou: None, idiomas: BTreeMap::new() });
        }
        let painel = self.item(None);
        let app = l.and_then(|l| l.app.as_ref()).filter(|a| lista::versao(&a.versao) > lista::versao(env!("CARGO_PKG_VERSION"))).map(|a| a.versao.clone()).unwrap_or_default();
        Estado { painel_novo: l.filter(|l| passou(&l.painel.versao, &painel)).map(|l| l.painel.versao.clone()).unwrap_or_default(), painel, mods, premiere: self.premieres.last().map(inteira).unwrap_or_default(), premieres: self.premieres.iter().map(inteira).collect(), aberto: (self.aberto)(), recado, app, sistema: if self.mac { "mac" } else { "windows" }, modo: self.app(MODO).exists(), ferramentas: l.map(|l| l.painel.ferramentas.clone()).unwrap_or_default() }
    }
    /// A mesma conta do motor: "27.0" inclui 27.0.1.
    /// Também diz em quais das versões deste PC o mod fica de fora: se serve em uma delas, vale instalar.
    fn serve(&self, f: &lista::Faixa) -> (&'static str, String) {
        let p = |t: &Option<String>| t.as_deref().map(lista::versao).unwrap_or_default();
        let (de, ate) = (p(&f.de), p(&f.ate));
        let dentro = |v: &[u32; 3]| v[..de.len().min(3)] >= de[..de.len().min(3)] && v[..ate.len().min(3)] <= ate[..ate.len().min(3)];
        let fora: Vec<_> = self.premieres.iter().filter(|v| !dentro(v)).map(curta).collect();
        (if fora.is_empty() { "" } else if fora.len() < self.premieres.len() { if f.firme { "parte-nao" } else { "parte" } } else if f.firme { "nao" } else { "testar" }, fora.join(", "))
    }

    // ------------------------------------------------------------ mudar

    /// Ao abrir o app e antes de cada mudança: termina ou desfaz o que ficou no meio.
    pub fn recuperar(&self) -> Result<(), String> {
        let _t = self.trava()?;
        if (self.aberto)() { return Ok(()); }
        self.recuperar_tudo()?;
        // Outro programa pode ter desligado o modo de que o painel sem assinatura precisa.
        match self.depurar { Some(d) if self.app(MODO).exists() => d(true, &self.app(MODO)), _ => Ok(()) }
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
                let r = self.pegar(&format!("{de}/{nome}"), &format!("{nome} chegou diferente do que a lista diz. Nada foi mudado"), |_, b| (sha256(&b) == *h).then_some(b)).and_then(|b| gravar(&pasta.join(nome), &b));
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
            if !l.painel.arquivos.contains_key(ASSINATURA) && self.depurar.is_none() { return Err("Esta versão do painel não tem a assinatura que o Premiere exige".into()); }
        }
        let mut fazer = vec![];
        let mut total = if com_painel { l.painel.arquivos.len() } else { 0 };
        for id in ids {
            let m = l.mods.iter().find(|m| m.id == *id).ok_or_else(|| format!("{id} não está na lista de mods"))?;
            let trocado = format!("{} chegou diferente do que a lista diz. Tente de novo daqui a pouco", m.nome);
            let (lacre, t, s) = self.pegar(&format!("mods/{id}/lacre.txt"), &trocado, |o, t| {
                let s = Some(()).filter(|_| sha256(&t) == m.lacre).and_then(|_| o.pegar(&format!("mods/{id}/lacre.assinatura")).ok())?;
                let l = lista::ler_lacre(&self.chave, id, &t, &s, self.mac).filter(|x| x.versao == m.versao)?;
                Some((l, t, s))
            })?;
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
                self.modo()?;
            }
            // Só o efeito faltando não é o mod estragado: a versão de agora ainda vale como volta.
            for (id, lacre, ..) in &fazer { let t = self.troca(Some(id)); let v = self.mod_inteiro(&t.atual, id); t.por(t.atual.exists() && v.is_none_or(|v| v == lacre.versao))?; }
            Ok(())
        })();
        if r.is_err() { let _ = self.recuperar_tudo(); }
        for o in &self.origens { o.soltar(); }
        r.and(if faltou.is_empty() { Ok(()) } else { Err(faltou) })
    }

    // ------------------------------------------------------------ sozinho

    /// A vez de esperar o Premiere fechar é de um só. O sistema solta quando o programa acaba.
    pub fn vez(&self) -> Option<std::fs::File> { self.travar("espera").ok().flatten() }
    fn nota(&self) -> Atualizado { std::fs::read(self.app("atualizado.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default() }
    /// O que dá para trocar sem ninguém olhando: o que já está instalado e inteiro. Mod novo, estragado, retirado ou de quem desenvolve fica
    /// para a janela. `pendentes`: também os que já ficaram esperando a permissão, nesta mesma versão.
    fn atrasados(&self, pendentes: bool) -> (Vec<Mudou>, bool) {
        let (e, n) = (self.estado(self.guardada().as_ref(), String::new()), self.nota());
        if e.painel.situacao != "ok" { return (vec![], false); }
        let m = e.mods.into_iter().filter(|m| m.item.situacao == "ok" && !m.nova.is_empty()).map(|m| Mudou { id: m.id, de: m.item.versao, para: m.nova });
        (m.filter(|m| pendentes || !n.faltam.iter().any(|f| f.id == m.id && f.para == m.para)).collect(), !e.painel_novo.is_empty())
    }
    pub fn tem_atraso(&self) -> bool { let (m, p) = self.atrasados(false); p || !m.is_empty() }
    /// Troca tudo o que `atrasados` diz e anota para o painel. Quem chama não pode perguntar nada: `elevar` já vem recusando.
    pub fn atualizar(&self) -> Result<(), String> {
        let ((antes, painel), mut n) = (self.atrasados(false), self.nota());
        let r = if antes.is_empty() && !painel { Ok(()) } else { self.instalar(&antes.iter().map(|m| m.id.clone()).collect::<Vec<_>>(), painel, &|_, _| {}) };
        let (falta, falta_painel) = self.atrasados(true);
        for m in antes.into_iter().filter(|m| !falta.iter().any(|f| f.id == m.id)) {
            // Duas trocas antes de a pessoa ver: conta a partir da versão que ela conhecia.
            match n.mods.iter_mut().find(|x| x.id == m.id) { Some(x) => x.para = m.para, None => n.mods.push(m) }
        }
        let trocou = painel && !falta_painel;
        if trocou { n.painel = self.item(None).versao; }
        // Só a falta de permissão deixa um mod para trás com o resto feito. Sem internet, nada foi feito e amanhã tenta de novo.
        let so_permissao = r.as_ref().err().is_some_and(|e| e.starts_with(efeito::RECUSADO));
        if r.is_ok() || so_permissao { n.faltam = falta; }
        n.app = self.estado(self.guardada().as_ref(), String::new()).app;
        gravar(&self.app("atualizado.json"), &serde_json::to_vec(&n).unwrap_or_default())?;
        if so_permissao { Ok(()) } else { r }
    }
    /// O painel escondido chama isto uma vez por dia, com o Premiere aberto. Se há versão nova do que a pessoa já tem, fica esperando o Premiere
    /// fechar, sem janela e sem perguntar nada, e troca. O que precisa da permissão de administrador fica para a janela do app.
    pub fn sozinho(&mut self, passo: std::time::Duration) -> i32 {
        let Some(_vez) = self.vez() else { return 0 };
        self.elevar = |_, _, _| Err(efeito::RECUSADO.into());
        loop {
            // De novo a cada volta: o Premiere pode ter ficado dias aberto, e a lista de então já não valer.
            let (l, erro) = self.lista(true);
            if l.is_none() || !erro.is_empty() { return 1; }
            if !self.tem_atraso() { return self.atualizar().is_err() as i32; }
            if (self.aberto)() {
                while (self.aberto)() { std::thread::sleep(passo); }
                // Quem fecha para abrir de novo em seguida não deve encontrar o app no meio do caminho.
                std::thread::sleep(passo);
                continue;
            }
            match self.atualizar() { Ok(()) => return 0, Err(e) if e == ABERTO => {} Err(_) => return 1 }
        }
    }
    /// Onde este programa está: é por aqui que o painel escondido o acha (js/agente.js de lá).
    pub fn anotar_programa(&self, eu: &Path) { let _ = gravar(&self.app("programa.txt"), eu.to_string_lossy().as_bytes()); }

    pub fn voltar(&self, id: Option<&str>) -> Result<(), String> {
        let _t = self.trava()?;
        if (self.aberto)() { return Err(ABERTO.into()); }
        self.recuperar_tudo()?;
        let t = self.troca(self.certo(id)?);
        if id.is_some_and(|id| self.mod_inteiro(&t.guardado, id).is_none()) { return Err("A versão anterior guardada não está inteira".into()); }
        t.pode_voltar()?;
        if let Some(id) = id {
            let vem = self.efeitos_de(&t.guardado, id);
            let sai: Vec<_> = self.efeitos_postos(id).into_iter().filter(|n| !vem.iter().any(|v| v.nome == *n)).collect();
            let por = if self.efeitos_certos(&t.guardado, id) { vec![] } else { vec![t.guardado.clone()] };
            self.com_efeito(&por, &sai)?;
        }
        t.voltar()?;
        if id.is_none() { self.modo()?; }
        Ok(())
    }
    /// O painel que ficou tem assinatura? Então o Premiere o aceita como qualquer outro, e o modo volta a ser o da pessoa.
    fn modo(&self) -> Result<(), String> { self.depurar.map_or(Ok(()), |d| d(!self.troca(None).atual.join(ASSINATURA).is_file(), &self.app(MODO))) }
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
        if let Some(d) = self.depurar { d(false, &self.app(MODO))?; }
        for p in ["instalados", "trocas", "exec", "pedidos", "sessoes"] { apagar(&self.local.join(p))?; }
        for p in ["trocas", "parenting"] { apagar(&self.remoto.join(p))?; }
        for f in ANOTADOS { let _ = std::fs::remove_file(self.local.join(f)); }
        for f in std::fs::read_dir(&self.local).into_iter().flatten().flatten() { if de_um_premiere(&f.file_name().to_string_lossy()) { let _ = std::fs::remove_file(f.path()); } }
        drop(trava);
        apagar(&self.local.join("app"))?;
        // Só saem se ficaram vazias.
        for p in [&self.local, &self.remoto] { let _ = std::fs::remove_dir(p); }
        Ok(())
    }

    /// O que a pessoa criou no painel. Só quando ela pede para apagar também as escolhas.
    pub fn esquecer_criados(&self) {
        for f in ["temas.json", "icones-faixas.json"] { let _ = std::fs::remove_file(self.local.join(f)); }
        let _ = std::fs::remove_dir(&self.local); // só se ficou vazia
    }

    /// O instalador do próprio app, já conferido. Quem chama abre e sai.
    pub fn app_novo(&self) -> Result<PathBuf, String> {
        let a = self.guardada().and_then(|l| l.app).ok_or("Não há versão nova do app")?;
        let b = self.pegar(&a.arquivo, "O instalador chegou diferente do que a lista diz. Nada foi mudado", |_, b| (sha256(&b) == a.sha256).then_some(b))?;
        let f = self.app(if self.mac { "PrimeMod-instalador.dmg" } else { "PrimeMod-instalador.exe" });
        gravar(&f, &b)?;
        Ok(f)
    }
}

/// O que o PrimeMod anota para si. De propósito não estão aqui `expressoes*`, `solo-video.json` e `pausas.json`: eles guardam como o
/// projeto era, e sem eles o botão Tirar não teria o que devolver se a pessoa instalar de novo.
const ANOTADOS: [&str; 9] = ["inserir.json", "log.txt", "quedas.json", "faixas.txt", "relatos.json", "conferencia.json", "avisos.json", "fala.txt", "expressoes-linhas.txt"];
/// Recado entre o painel e um mod, com o número do Premiere no nome: selos-1234.txt. A mesma lista de `DE_UM_SO`, em js/quedas.js do painel.
fn de_um_premiere(nome: &str) -> bool {
    ["solo-video", "icones-faixas", "minimapa", "minimapa-agulha", "minimapa-alvo", "selos", "expressoes", "expressoes-sinais", "miniatura", "miniatura-quadro", "miniatura-pronta", "jl-cut", "desfazer-nest", "puppet",
        "inserir", "null-ajuste", "cor-comando", "troca"].iter().any(|m| nome.strip_prefix(m).and_then(|r| r.strip_prefix('-')).is_some_and(|r| {
            let n = r.trim_start_matches(|c: char| c.is_ascii_digit());
            n.len() < r.len() && n.starts_with(['-', '.'])
        }))
}

#[cfg(test)]
#[path = "nucleo_testes.rs"]
mod testes;

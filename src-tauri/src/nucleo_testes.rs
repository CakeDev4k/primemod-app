// Numa pasta temporária, com pacotes assinados por uma chave que só existe durante o teste.
use super::*;
use crate::assinatura::teste::{par, Par};
use std::cell::Cell;

thread_local!(static ABERTO: Cell<bool> = const { Cell::new(false) });
const A: &str = "premiere-a";
const B: &str = "premiere-b";

struct Mesa { d: tempfile::TempDir, k: Par, n: Nucleo }
fn por(f: PathBuf, b: &[u8]) -> String { std::fs::create_dir_all(f.parent().unwrap()).unwrap(); std::fs::write(f, b).unwrap(); sha256(b) }
fn mesa() -> Mesa {
    ABERTO.with(|a| a.set(false));
    let (d, k) = (tempfile::tempdir().unwrap(), par());
    let p = |s: &str| d.path().join(s);
    let n = Nucleo { cep: p("cep"), local: p("local"), remoto: p("remoto"), chave: k.1.clone(), origem: Origem::Pasta(p("pacote")), aberto: || ABERTO.with(|a| a.get()), premiere: Some([27, 0, 1]) };
    Mesa { d, k, n }
}
impl Mesa {
    fn pacote(&self) -> PathBuf { self.d.path().join("pacote") }
    fn publicar(&self, numero: u64, painel: &str, mods: &[(&str, &str)]) {
        let _ = std::fs::remove_dir_all(self.pacote());
        let mut arq = serde_json::Map::new();
        for (f, t) in [("CSXS/manifest.xml", format!("<x ExtensionBundleVersion=\"{painel}\">")), ("META-INF/signatures.xml", "s".into()), ("js/painel.js", format!("painel {painel}"))] {
            arq.insert(f.into(), por(self.pacote().join("painel").join(f), t.as_bytes()).into());
        }
        let ms: Vec<_> = mods.iter().map(|(id, v)| {
            let p = self.pacote().join("mods").join(id);
            let t = format!("primemod-mod 1\nid={id}\nversao={v}\nsha256={}\narquivo:mod.json={}\n", por(p.join("mod.dll"), format!("{id} {v}").as_bytes()), por(p.join("mod.json"), b"{}"));
            por(p.join("lacre.assinatura"), &self.k.assinar(t.as_bytes()));
            serde_json::json!({ "id": id, "nome": id, "resumo": "r", "autor": "a", "versao": v, "premiere": { "de": "27.0", "ate": "27.0" }, "lacre": por(p.join("lacre.txt"), t.as_bytes()) })
        }).collect();
        let app = serde_json::json!({ "versao": "9.0.0", "arquivo": "PrimeMod-9.exe", "sha256": por(self.pacote().join("PrimeMod-9.exe"), b"app") });
        self.assinar(serde_json::json!({ "tipo": "primemod-lista", "numero": numero, "painel": { "versao": painel, "arquivos": arq }, "mods": ms, "app": app }));
    }
    fn assinar(&self, l: serde_json::Value) {
        let t = serde_json::to_vec(&l).unwrap();
        por(self.pacote().join("lista.assinatura"), &self.k.assinar(&t));
        por(self.pacote().join("lista.json"), &t);
    }
    fn ve(&self) -> Estado { let (l, r) = self.n.lista(true); self.n.estado(l.as_ref(), r) }
    fn poe(&self, ids: &[&str]) -> Result<(), String> { self.n.instalar(&ids.iter().map(|s| s.to_string()).collect::<Vec<_>>(), false, &|_, _| {}) }
    fn m(&self, id: &str) -> Item { self.n.item(Some(id)) }
    fn sobras(&self) -> Vec<String> { ["local", "remoto"].iter().flat_map(|b| ["preparo", "lixo", "estragado"].map(|p| self.d.path().join(b).join("trocas").join(p))).flat_map(|p| arquivos(&p)).collect() }
}
fn i(v: &str, s: &'static str, a: &str) -> Item { Item { versao: v.into(), situacao: s, anterior: a.into() } }

#[test]
fn instala_atualiza_volta_e_remove() {
    let m = mesa();
    m.publicar(1, "1.0.0", &[(A, "1.0.0"), (B, "1.0.0")]);
    let e = m.ve();
    assert_eq!((e.painel.situacao, e.painel_novo.as_str(), e.recado.as_str(), e.app.as_str()), ("ausente", "1.0.0", "", "9.0.0"));
    let conta = Mutex::new(vec![]);
    m.n.instalar(&[A.into()], false, &|a, b| conta.lock().unwrap().push((a, b))).unwrap();
    assert_eq!(conta.into_inner().unwrap().iter().max(), Some(&(5, 5)), "3 do painel, que vai junto, e 2 do mod");
    assert_eq!((m.n.item(None), m.m(A), m.m(B).situacao), (i("1.0.0", "ok", ""), i("1.0.0", "ok", ""), "ausente"));
    assert!(m.ve().mods[0].nova.is_empty());

    m.publicar(2, "1.1.0", &[(A, "1.10.0"), (B, "1.0.0")]);
    assert_eq!((m.ve().painel_novo.as_str(), m.ve().mods[0].nova.as_str()), ("1.1.0", "1.10.0"));
    m.n.instalar(&[A.into(), B.into()], true, &|_, _| {}).unwrap();
    assert_eq!((m.n.item(None), m.m(A), m.m(B)), (i("1.1.0", "ok", "1.0.0"), i("1.10.0", "ok", "1.0.0"), i("1.0.0", "ok", "")));

    m.n.voltar(Some(A)).unwrap();
    m.n.voltar(None).unwrap();
    assert_eq!((m.n.item(None), m.m(A)), (i("1.0.0", "ok", "1.1.0"), i("1.0.0", "ok", "1.10.0")));
    m.n.voltar(Some(A)).unwrap();
    assert_eq!(m.m(A), i("1.10.0", "ok", "1.0.0"));
    assert!(m.n.voltar(Some(B)).is_err() && m.n.voltar(Some("../b")).is_err() && m.n.remover("..").is_err());

    m.n.remover(A).unwrap();
    assert_eq!((m.m(A).situacao, m.m(B).situacao, m.sobras().len()), ("ausente", "ok", 0));
    por(m.d.path().join("local/de-outro.txt"), b"x");
    m.n.remover_tudo().unwrap();
    assert_eq!(m.n.item(None).situacao, "ausente");
    assert_eq!(arquivos(&m.d.path().join("local")), ["de-outro.txt"], "só sai o que é nosso");
    assert!(!m.d.path().join("remoto").exists());
}

#[test]
fn premiere_aberto_nao_deixa_mudar_nada() {
    let m = mesa();
    m.publicar(1, "1.0.0", &[(A, "1.0.0")]);
    m.ve(); m.poe(&[A]).unwrap();
    m.publicar(2, "1.1.0", &[(A, "1.1.0")]); m.ve();
    ABERTO.with(|a| a.set(true));
    for r in [m.poe(&[A]), m.n.voltar(Some(A)), m.n.remover(A), m.n.remover_tudo()] { assert_eq!(r, Err(ABERTO_TEXTO.into())); }
    assert_eq!(m.m(A), i("1.0.0", "ok", ""));
}
const ABERTO_TEXTO: &str = super::ABERTO;

#[test]
fn arquivo_lacre_ou_lista_trocados_nao_mudam_nada() {
    let m = mesa();
    m.publicar(5, "1.0.0", &[(A, "1.0.0"), (B, "1.0.0")]);
    m.ve(); m.poe(&[A]).unwrap();
    for f in ["mods/premiere-a/mod.dll", "mods/premiere-a/lacre.txt", "mods/premiere-a/lacre.assinatura", "painel/js/painel.js"] {
        m.publicar(6, "1.1.0", &[(A, "1.1.0"), (B, "1.1.0")]); m.ve();
        let mut b = std::fs::read(m.pacote().join(f)).unwrap(); let meio = b.len() / 2; b[meio] ^= 1;
        std::fs::write(m.pacote().join(f), b).unwrap();
        // O B está certo, e mesmo assim nada entra pela metade.
        assert!(m.n.instalar(&[B.into(), A.into()], true, &|_, _| {}).is_err(), "{f}");
        std::fs::remove_file(m.pacote().join(f)).unwrap();
        assert!(m.n.instalar(&[B.into(), A.into()], true, &|_, _| {}).is_err(), "{f}");
        assert_eq!((m.n.item(None), m.m(A), m.m(B).situacao, m.sobras().len()), (i("1.0.0", "ok", ""), i("1.0.0", "ok", ""), "ausente", 0), "{f}");
    }
    m.publicar(4, "2.0.0", &[(A, "2.0.0")]);
    assert!(m.ve().recado.contains("mais antiga"));
    m.publicar(7, "2.0.0", &[(A, "2.0.0")]);
    let mut b = std::fs::read(m.pacote().join("lista.json")).unwrap(); b.push(b' '); std::fs::write(m.pacote().join("lista.json"), b).unwrap();
    let e = m.ve();
    assert!(e.recado.contains("assinatura") && e.mods.iter().all(|x| x.item.versao != "2.0.0" && x.nova != "2.0.0"), "vale a última lista boa");
    // Outra pessoa, com outra chave, assinando tudo certinho.
    let outra = Mesa { d: tempfile::tempdir().unwrap(), k: par(), n: mesa().n };
    outra.publicar(9, "3.0.0", &[(A, "3.0.0")]);
    for f in ["lista.json", "lista.assinatura"] { std::fs::copy(outra.pacote().join(f), m.pacote().join(f)).unwrap(); }
    assert!(m.ve().recado.contains("assinatura"));
    // Assinada de verdade, mas com um nome que sai da pasta, ou painel que o Premiere recusaria.
    let h = "0".repeat(64);
    m.assinar(serde_json::json!({ "tipo": "primemod-lista", "numero": 10, "painel": { "versao": "1", "arquivos": { "../../x": h } }, "mods": [] }));
    assert!(m.ve().recado.contains("nome"));
    m.assinar(serde_json::json!({ "tipo": "primemod-lista", "numero": 10, "painel": { "versao": "1", "arquivos": { "js/x": h } }, "mods": [] }));
    assert_eq!(m.ve().recado, "");
    assert!(m.n.instalar(&[], true, &|_, _| {}).unwrap_err().contains("assinatura que o Premiere exige"));
}

/// O PC desliga depois de cada renomear. Ao abrir de novo, ou está como antes ou como depois, e nunca sem o mod.
#[test]
fn queda_em_qualquer_ponto_da_troca() {
    for conserto in [false, true] { for tem_volta in [false, true] { for voltar in [false, true] { for quantos in 0..=4 {
        if voltar && (!tem_volta || conserto) { continue; }
        let m = mesa();
        for (n, v) in [(1, "1.0.0"), (2, "2.0.0")] { if n == 2 && !tem_volta { break; } m.publicar(n, "1.0.0", &[(A, v)]); m.ve(); m.poe(&[A]).unwrap(); }
        let (antes, t) = (m.m(A), m.n.troca(Some(A)));
        if !voltar {
            m.publicar(3, "1.0.0", &[(A, "3.0.0")]);
            for f in arquivos(&m.pacote().join("mods").join(A)) { por(t.preparo.join(&f), &std::fs::read(m.pacote().join("mods").join(A).join(&f)).unwrap()); }
        }
        let passos = if voltar { t.passos_voltar() } else { t.passos_por(conserto) };
        for (de, para) in passos.iter().take(quantos) { std::fs::create_dir_all(para.parent().unwrap()).unwrap(); std::fs::rename(de, para).unwrap(); }
        m.n.recuperar().unwrap();
        let (d, caso) = (m.m(A), format!("conserto {conserto}, volta {tem_volta}, voltar {voltar}, {quantos} passos"));
        assert_eq!(m.sobras().len(), 0, "{caso}");
        let depois = if voltar { i("1.0.0", "ok", "2.0.0") } else { i("3.0.0", "ok", if conserto { if tem_volta { "1.0.0" } else { "" } } else { &antes.versao }) };
        if quantos >= passos.len() { assert_eq!(d, depois, "{caso}"); }
        // No conserto o de antes estava estragado: volta o guardado, ou fica por instalar.
        else if conserto && quantos == 1 { assert_eq!(d, if tem_volta { i("1.0.0", "ok", "") } else { Item { situacao: "ausente", ..Default::default() } }, "{caso}"); }
        else { assert!(d == antes || d == depois, "{caso}: {d:?}"); }
    } } } }
}

#[test]
fn estragado_e_consertado_sem_guardar_o_ruim() {
    let m = mesa();
    m.publicar(1, "1.0.0", &[(A, "1.0.0")]); m.ve(); m.poe(&[A]).unwrap();
    let f = m.d.path().join("local/instalados").join(A).join("mod.dll");
    std::fs::write(&f, b"virus").unwrap();
    por(m.d.path().join("cep").join(PAINEL).join("a-mais.txt"), b"x");
    let e = m.ve();
    assert_eq!((e.painel.situacao, e.painel_novo.as_str(), e.mods[0].item.situacao, e.mods[0].nova.as_str()), ("estragado", "1.0.0", "estragado", "1.0.0"));
    m.n.instalar(&[A.into()], true, &|_, _| {}).unwrap();
    assert_eq!((m.n.item(None), m.m(A)), (i("1.0.0", "ok", ""), i("1.0.0", "ok", "")));
}

#[test]
fn instalacao_de_desenvolvimento_fica_intocada() {
    let m = mesa();
    m.publicar(1, "1.0.0", &[(A, "1.0.0")]); m.ve();
    let codigo = m.d.path().join("codigo");
    por(codigo.join("CSXS/manifest.xml"), b"<x ExtensionBundleVersion=\"0.3.0\">");
    std::fs::create_dir_all(&m.n.cep).unwrap();
    let s = std::process::Command::new("cmd").args(["/c", "mklink", "/J"]).arg(m.n.cep.join(PAINEL)).arg(&codigo).output().unwrap();
    assert!(s.status.success());
    assert_eq!((m.ve().painel, m.ve().painel_novo), (i("0.3.0", "desenvolvimento", ""), String::new()));
    assert!(m.n.instalar(&[], true, &|_, _| {}).is_err() && m.n.voltar(None).is_err() && m.n.remover_tudo().is_err());
    m.poe(&[A]).unwrap();
    assert_eq!((m.m(A).situacao, arquivos(&codigo)), ("ok", vec!["CSXS/manifest.xml".to_string()]));
}

#[test]
fn dois_apps_versoes_e_app_novo() {
    let m = mesa();
    m.publicar(1, "1.0.0", &[(A, "1.0.0")]); m.ve();
    let t = m.n.trava().unwrap();
    assert!(m.poe(&[A]).unwrap_err().contains("outra janela"));
    drop(t); m.poe(&[A]).unwrap();
    let f = |de: Option<&str>, ate: Option<&str>, firme| m.n.serve(&lista::Faixa { de: de.map(Into::into), ate: ate.map(Into::into), firme });
    assert_eq!([f(Some("27.0"), Some("27.0"), false), f(Some("27.1"), None, false), f(None, Some("26.5"), true), f(None, None, false)], ["", "testar", "nao", ""]);
    assert_eq!(std::fs::read(m.n.app_novo().unwrap()).unwrap(), b"app");
    std::fs::write(m.pacote().join("PrimeMod-9.exe"), b"outro").unwrap();
    assert!(m.n.app_novo().is_err());
}

/// O pacote de verdade, feito por modspremiere/empacotar.mjs. Roda pelo testar.ps1.
#[test]
#[ignore]
fn pacote_do_projeto() {
    let r = PathBuf::from(std::env::var("PRIMEMOD_ENSAIO").unwrap());
    let mut m = mesa();
    m.n.chave = std::fs::read_to_string(r.join("chave.txt")).unwrap().trim().into();
    m.n.origem = Origem::Pasta(r.join("pacote"));
    let e = m.ve();
    assert_eq!((e.recado.as_str(), e.mods.len()), ("", 7));
    let ids: Vec<_> = e.mods.iter().map(|x| x.id.clone()).collect();
    m.n.instalar(&ids, true, &|_, _| {}).unwrap();
    let e = m.ve();
    assert!(e.painel.situacao == "ok" && e.painel_novo.is_empty() && e.mods.iter().all(|x| x.item.situacao == "ok" && x.nova.is_empty()));
}

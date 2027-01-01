//! ECDSA P-256 e SHA-256, iguais no Windows e no Mac. É a mesma conferência do motor (modspremiere/nativo/src/lacre.rs).
//! O `ring` já vem com o https do app: não é uma peça a mais.
use ring::{digest, signature};

pub fn sha256(b: &[u8]) -> String { digest::digest(&digest::SHA256, b).as_ref().iter().map(|x| format!("{x:02x}")).collect() }

fn de_hex(t: &str) -> Option<Vec<u8>> {
    let t = t.trim();
    if t.len() % 2 != 0 || !t.is_ascii() { return None; }
    (0..t.len() / 2).map(|i| u8::from_str_radix(&t[i * 2..i * 2 + 2], 16).ok()).collect()
}

/// Chave só de zeros é "ainda não há chave": nada vale.
pub fn conferir(chave: &str, texto: &[u8], assinatura: &[u8]) -> bool {
    let Some(xy) = de_hex(chave).filter(|c| c.len() == 64 && c.iter().any(|b| *b != 0)) else { return false };
    // 4 é o jeito de dizer "x e y por inteiro".
    signature::UnparsedPublicKey::new(&signature::ECDSA_P256_SHA256_FIXED, [&[4], &xy[..]].concat()).verify(texto, assinatura).is_ok()
}

#[cfg(test)]
pub mod teste {
    use super::*;
    use ring::rand::SystemRandom;
    use ring::signature::{EcdsaKeyPair, KeyPair, ECDSA_P256_SHA256_FIXED_SIGNING};
    /// Uma chave que só existe durante o teste.
    pub struct Par(EcdsaKeyPair, pub String);
    pub fn par() -> Par {
        let (a, r) = (&ECDSA_P256_SHA256_FIXED_SIGNING, SystemRandom::new());
        let k = EcdsaKeyPair::from_pkcs8(a, EcdsaKeyPair::generate_pkcs8(a, &r).unwrap().as_ref(), &r).unwrap();
        let p = k.public_key().as_ref()[1..].iter().map(|x| format!("{x:02x}")).collect();
        Par(k, p)
    }
    impl Par { pub fn assinar(&self, t: &[u8]) -> Vec<u8> { self.0.sign(&SystemRandom::new(), t).unwrap().as_ref().to_vec() } }
    #[test]
    fn assina_e_confere() {
        let (a, b) = (par(), par());
        let mut s = a.assinar(b"oi");
        assert!(conferir(&a.1, b"oi", &s));
        assert!(!conferir(&a.1, b"oI", &s) && !conferir(&b.1, b"oi", &s) && !conferir(&"0".repeat(128), b"oi", &s) && !conferir("", b"oi", &s) && !conferir(&a.1, b"oi", &s[..63]));
        s[9] ^= 1;
        assert!(!conferir(&a.1, b"oi", &s));
        assert_eq!(sha256(b"abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }
}

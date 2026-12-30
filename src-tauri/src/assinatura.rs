//! ECDSA P-256 e SHA-256 pelo próprio Windows. É a mesma conferência do motor (modspremiere/nativo/src/lacre.rs).
use windows_sys::Win32::Security::Cryptography::*;

fn resumo(b: &[u8]) -> [u8; 32] {
    let mut r = [0u8; 32];
    let s = unsafe { BCryptHash(BCRYPT_SHA256_ALG_HANDLE, std::ptr::null(), 0, b.as_ptr(), b.len() as u32, r.as_mut_ptr(), 32) };
    assert_eq!(s, 0, "o Windows não calculou o SHA-256");
    r
}
pub fn sha256(b: &[u8]) -> String { resumo(b).iter().map(|x| format!("{x:02x}")).collect() }

fn de_hex(t: &str) -> Option<Vec<u8>> {
    let t = t.trim();
    if t.len() % 2 != 0 || !t.is_ascii() { return None; }
    (0..t.len() / 2).map(|i| u8::from_str_radix(&t[i * 2..i * 2 + 2], 16).ok()).collect()
}

/// Chave só de zeros é "ainda não há chave": nada vale.
pub fn conferir(chave: &str, texto: &[u8], assinatura: &[u8]) -> bool {
    let Some(xy) = de_hex(chave).filter(|c| c.len() == 64 && c.iter().any(|b| *b != 0)) else { return false };
    if assinatura.len() != 64 { return false; }
    let h = resumo(texto);
    let mut b = BCRYPT_ECDSA_PUBLIC_P256_MAGIC.to_le_bytes().to_vec();
    b.extend(32u32.to_le_bytes());
    b.extend(xy);
    unsafe {
        let mut k: BCRYPT_KEY_HANDLE = std::ptr::null_mut();
        if BCryptImportKeyPair(BCRYPT_ECDSA_P256_ALG_HANDLE, std::ptr::null_mut(), BCRYPT_ECCPUBLIC_BLOB, &mut k, b.as_ptr(), b.len() as u32, 0) != 0 { return false; }
        let r = BCryptVerifySignature(k, std::ptr::null(), h.as_ptr(), 32, assinatura.as_ptr(), 64, 0);
        BCryptDestroyKey(k);
        r == 0
    }
}

#[cfg(test)]
pub mod teste {
    use super::*;
    /// Uma chave que só existe durante o teste.
    pub struct Par(BCRYPT_KEY_HANDLE, pub String);
    pub fn par() -> Par {
        unsafe {
            let mut k: BCRYPT_KEY_HANDLE = std::ptr::null_mut();
            assert_eq!(BCryptGenerateKeyPair(BCRYPT_ECDSA_P256_ALG_HANDLE, &mut k, 256, 0), 0);
            assert_eq!(BCryptFinalizeKeyPair(k, 0), 0);
            let (mut b, mut n) = ([0u8; 72], 0);
            assert_eq!(BCryptExportKey(k, std::ptr::null_mut(), BCRYPT_ECCPUBLIC_BLOB, b.as_mut_ptr(), 72, &mut n, 0), 0);
            Par(k, b[8..].iter().map(|x| format!("{x:02x}")).collect())
        }
    }
    impl Par {
        pub fn assinar(&self, t: &[u8]) -> Vec<u8> {
            let (h, mut s, mut n) = (resumo(t), vec![0u8; 64], 0);
            unsafe { assert_eq!(BCryptSignHash(self.0, std::ptr::null(), h.as_ptr(), 32, s.as_mut_ptr(), 64, &mut n, 0), 0); }
            s
        }
    }
    #[test]
    fn assina_e_confere() {
        let (a, b) = (par(), par());
        let mut s = a.assinar(b"oi");
        assert!(conferir(&a.1, b"oi", &s));
        assert!(!conferir(&a.1, b"oI", &s) && !conferir(&b.1, b"oi", &s) && !conferir(&"0".repeat(128), b"oi", &s) && !conferir("", b"oi", &s));
        s[9] ^= 1;
        assert!(!conferir(&a.1, b"oi", &s));
        assert_eq!(sha256(b"abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }
}

// Tests de la signature des mises à jour. Écrits par Claude, à ne pas modifier.
use super::*;
use ring::signature::{Ed25519KeyPair, KeyPair};

fn signee(paire: &Ed25519KeyPair) -> Annonce {
    let mut a = Annonce { version: "0.3.0".into(), notes: "n".into(), url: "u".into(), sha256: "a".repeat(64), taille: 5, signature: vec![0; 64] };
    a.signature = paire.sign(message_signe(&a).as_bytes()).as_ref().to_vec();
    a
}
fn paire(n: u8) -> (Ed25519KeyPair, String) {
    let p = Ed25519KeyPair::from_seed_unchecked(&[n; 32]).unwrap();
    let cle = p.public_key().as_ref().iter().map(|o| format!("{o:02x}")).collect();
    (p, cle)
}

#[test]
fn une_vraie_signature_passe() {
    let (p, cle) = paire(1);
    assert!(signature_valide(&signee(&p), &cle));
    assert!(signature_valide(&signee(&p), &format!("{cle}\n")), "un retour à la ligne dans le fichier de clé ne gêne pas");
}

#[test]
fn toute_modification_est_refusee() {
    let (p, cle) = paire(1);
    let mut a = signee(&p); a.version = "0.4.0".into(); assert!(!signature_valide(&a, &cle));
    let mut a = signee(&p); a.sha256 = "b".repeat(64); assert!(!signature_valide(&a, &cle));
    let mut a = signee(&p); a.taille = 6; assert!(!signature_valide(&a, &cle));
    let mut a = signee(&p); a.signature[0] ^= 1; assert!(!signature_valide(&a, &cle));
    assert!(!signature_valide(&signee(&p), &paire(2).1), "clé d'une autre personne");
    for mauvaise in ["", "zz", "00"] { assert!(!signature_valide(&signee(&p), mauvaise)); }
}

#[test]
fn la_cle_du_projet_est_bien_formee() {
    let c = CLE_PUBLIQUE.trim();
    assert_eq!(c.len(), 64);
    assert!(c.chars().all(|x| x.is_ascii_hexdigit()));
}

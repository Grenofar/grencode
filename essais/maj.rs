// Tests des mises à jour. Écrits par Claude, à ne pas modifier.
use super::*;
use serde_json::json;

#[test]
fn les_versions_sont_comparees_comme_des_nombres() {
    assert!(plus_recente("0.2.1", "0.2.0"));
    assert!(plus_recente("0.10.0", "0.9.9"));
    assert!(plus_recente("v1.0.0", "0.9.0"));
    assert!(!plus_recente("0.2.0", "0.2.0"));
    assert!(!plus_recente("0.1.9", "0.2.0"));
    for mauvais in ["", "1.0", "1.0.0-beta", "a.b.c", "1.0.0.0", "1.0.-1", "99999999999999999999.0.0"] {
        assert!(!plus_recente(mauvais, "0.0.1"), "« {mauvais} » doit être ignorée");
    }
}

fn annonce() -> serde_json::Value {
    json!({"version": "0.3.0", "notes": "Plus rapide", "url": "https://github.com/Grenofar/grencode/releases/download/v0.3.0/grencode-linux-x86_64",
        "sha256": "a".repeat(64), "taille": 5_000_000, "signature": "00".repeat(64)})
}

#[test]
fn une_bonne_annonce_est_lue() {
    let a = lire_annonce(&annonce().to_string()).unwrap();
    assert_eq!(a.version, "0.3.0");
    assert_eq!(a.notes, "Plus rapide");
    assert_eq!(a.taille, 5_000_000);
    assert_eq!(a.signature.len(), 64);
}

#[test]
fn les_annonces_louches_sont_refusees() {
    for (cle, val) in [("version", json!("abc")), ("url", json!("http://github.com/Grenofar/grencode/releases/download/x")), ("url", json!("https://autre-site.fr/grencode")),
        ("url", json!("https://github.com/Grenofar/grencode/releases/download/../../../../pirate/x/releases/download/a")),
        ("sha256", json!("zz")), ("sha256", json!("g".repeat(64))), ("taille", json!(0)), ("taille", json!(200_000_000)), ("signature", json!("00")), ("signature", json!("zz".repeat(64)))] {
        let mut a = annonce();
        a[cle] = val.clone();
        assert!(lire_annonce(&a.to_string()).is_err(), "{cle} = {val} doit être refusé");
    }
    assert!(lire_annonce("pas du json").is_err());
}

#[test]
fn l_empreinte_est_celle_du_fichier() {
    assert_eq!(empreinte(b"bonjour"), "2cb4b1431b84ec15d35ed83bb927e27e8967d75f4bcd9cc4b25c8d879ae23e18");
}

#[test]
fn le_remplacement_garde_l_ancienne_version() {
    use std::os::unix::fs::PermissionsExt;
    let d = std::env::temp_dir().join(format!("grencode-maj-{}", std::process::id()));
    std::fs::create_dir_all(&d).unwrap();
    let app = d.join("grencode");
    std::fs::write(&app, "ancienne").unwrap();
    remplacer(&app, b"nouvelle", &d.join("precedente")).unwrap();
    assert_eq!(std::fs::read(&app).unwrap(), b"nouvelle");
    assert_eq!(std::fs::read(d.join("precedente")).unwrap(), b"ancienne");
    assert_eq!(std::fs::metadata(&app).unwrap().permissions().mode() & 0o777, 0o755);
    assert_eq!(std::fs::read_dir(&d).unwrap().count(), 2, "aucun fichier temporaire oublié");
    std::fs::remove_dir_all(&d).unwrap();
}

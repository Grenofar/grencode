// Tests du navigateur intégré.
use super::*;

#[test]
fn les_sites_de_ce_pc_sont_reconnus() {
    for u in ["http://localhost:3000/a", "http://127.0.0.1", "https://127.8.9.1:8443/x?y", "http://[::1]:8000/", "http://app.localhost/", "http://LOCALHOST"] { assert!(de_ce_pc(u), "{u}"); }
    for u in ["https://example.com", "http://localhost.pirate.fr", "http://127.0.0.1.pirate.fr", "http://127.0.0.1@pirate.fr/", "http://pirate.fr/localhost", "http://pirate.fr?localhost", "http://192.168.1.2", "file:///etc/passwd", "http://0x7f.1.pirate.fr", ""] { assert!(!de_ce_pc(u), "{u}"); }
}
#[test]
fn les_adresses_sont_completees() {
    assert_eq!(adresse(" localhost:3000 ").unwrap(), "http://localhost:3000");
    assert_eq!(adresse("127.0.0.1:8000/a").unwrap(), "http://127.0.0.1:8000/a");
    assert_eq!(adresse("example.com").unwrap(), "https://example.com");
    for u in ["", "file:///etc/passwd", "javascript:alert(1)", "data:text/html,x", "deux mots", "ftp://a.fr", "http://"] { assert!(adresse(u).is_err(), "{u}"); }
}
#[test]
fn le_base64_est_juste() {
    for (a, b) in [("", ""), ("f", "Zg=="), ("fo", "Zm8="), ("foo", "Zm9v"), ("foobar", "Zm9vYmFy")] { assert_eq!(base64(a.as_bytes()), b); }
}
#[test]
fn voir_est_reserve_aux_ia_qui_lisent_les_images() {
    let noms = |i| definitions(i).as_array().unwrap().iter().map(|o| o["name"].as_str().unwrap().to_string()).collect::<Vec<_>>();
    assert!(noms(true).contains(&"voir".to_string()) && !noms(false).contains(&"voir".to_string()));
}

// Tests des profils d'IA. Écrits par Claude, à ne pas modifier.
use super::*;
use serde_json::json;

fn profil() -> Value {
    json!({"id": "ollama", "nom": "Ollama", "url": "http://127.0.0.1:11434/v1", "modele": "qwen3-coder:30b", "contexte": 32768, "images": false})
}

#[test]
fn un_bon_profil_est_accepte() {
    assert_eq!(valider(&profil()), Ok(()));
    let mut p = profil();
    p["url"] = json!("https://openrouter.ai/api/v1");
    assert_eq!(valider(&p), Ok(()));
}

#[test]
fn les_mauvais_profils_sont_refuses() {
    for (cle, val) in [("id", json!("")), ("id", json!("../x")), ("id", json!("a b")), ("nom", json!("  ")), ("modele", json!("")),
        ("url", json!("ftp://x/v1")), ("url", json!("127.0.0.1:11434")), ("url", json!("http://")), ("url", json!("http:///v1")), ("url", json!("http://:8080/v1")), ("contexte", json!(100)), ("contexte", json!("beaucoup"))] {
        let mut p = profil();
        p[cle] = val.clone();
        assert!(valider(&p).is_err(), "{cle} = {val} devrait être refusé");
    }
    let mut p = profil();
    p.as_object_mut().unwrap().remove("url");
    assert!(valider(&p).is_err());
}

#[test]
fn les_reglages_pour_qwen_code_sont_bons() {
    let r = reglages_qwen(&profil());
    let m = &r["modelProviders"]["openai"][0];
    assert_eq!(m["id"], "qwen3-coder:30b");
    assert_eq!(m["name"], "Ollama");
    assert_eq!(m["baseUrl"], "http://127.0.0.1:11434/v1");
    assert_eq!(m["envKey"], "GRENCODE_CLE");
    assert_eq!(m["generationConfig"]["contextWindowSize"], 32768);
    assert_eq!(m["generationConfig"]["modalities"]["image"], false);
    assert_eq!(m["generationConfig"]["samplingParams"]["max_tokens"], 32768);
    assert_eq!(r["security"]["auth"]["selectedType"], "openai");
    assert_eq!(r["model"]["name"], "qwen3-coder:30b");
}

#[test]
fn une_cle_n_apparait_jamais_dans_les_reglages() {
    let mut p = profil();
    p["cle"] = json!("sk-secret-123");
    assert!(!reglages_qwen(&p).to_string().contains("sk-secret"));
}

#[test]
fn les_modeles_proposes_par_un_serveur_sont_lus() {
    let r = json!({"object": "list", "data": [{"id": "a"}, {"id": "b"}, {"nom": "sans id"}]});
    assert_eq!(modeles_de(&r), vec!["a", "b"]);
    assert!(modeles_de(&json!({"erreur": 1})).is_empty());
}

#[test]
fn les_champs_facultatifs_sont_controles() {
    let mut p = profil();
    p["commande"] = json!("llama-server -m m.gguf --port 8080");
    p["verrou"] = json!("ia-code.verrou");
    assert_eq!(valider(&p), Ok(()));
    p["verrou"] = json!("../../x");
    assert!(valider(&p).is_err());
    p["verrou"] = json!("ok"); p["commande"] = json!(3);
    assert!(valider(&p).is_err());
}

#[test]
fn un_serveur_absent_ou_protege_est_reconnu() {
    use std::io::{Read, Write};
    let serveur = |reponse: &'static str| {
        let s = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = s.local_addr().unwrap().port();
        std::thread::spawn(move || { let (mut c, _) = s.accept().unwrap(); let mut b = [0; 2048]; let _ = c.read(&mut b); let _ = c.write_all(reponse.as_bytes()); });
        json!({"url": format!("http://127.0.0.1:{port}/v1")})
    };
    let corps = "{\"data\":[{\"id\":\"a\"}]}";
    let ok: &'static str = Box::leak(format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{corps}", corps.len()).into_boxed_str());
    assert_eq!(interroger(&serveur(ok)), (Reponse::Prete, vec!["a".to_string()]));
    assert_eq!(interroger(&serveur("HTTP/1.1 503 X\r\nContent-Length: 0\r\n\r\n")).0, Reponse::Charge);
    assert_eq!(interroger(&serveur("HTTP/1.1 401 X\r\nContent-Length: 0\r\n\r\n")).0, Reponse::CleRefusee);
    assert_eq!(interroger(&json!({"url": "http://127.0.0.1:9/v1"})).0, Reponse::Absente);
}

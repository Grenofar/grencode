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

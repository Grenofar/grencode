// Tests des connecteurs MCP. Écrits par Claude, à ne pas modifier.
use super::*;
use serde_json::json;

#[test]
fn un_connecteur_web_est_bien_range() {
    let r = ajouter(json!({"theme": "x"}), "exa", &json!({"type": "web", "url": "https://mcp.exa.ai/mcp", "entetes": {}})).unwrap();
    assert_eq!(r["mcpServers"]["exa"]["httpUrl"], "https://mcp.exa.ai/mcp");
    assert_eq!(r["theme"], "x", "les autres réglages doivent rester");
    assert!(r["mcpServers"]["exa"].get("headers").is_none(), "pas d'en-têtes vides");
}

#[test]
fn les_entetes_sont_gardes() {
    let r = ajouter(json!({}), "api", &json!({"type": "web", "url": "https://a.fr/mcp", "entetes": {"Authorization": "Bearer x"}})).unwrap();
    assert_eq!(r["mcpServers"]["api"]["headers"]["Authorization"], "Bearer x");
}

#[test]
fn une_commande_est_decoupee_avec_ses_guillemets() {
    let r = ajouter(json!({}), "fichiers", &json!({"type": "commande", "commande": "npx  -y serveur \"/home/moi/Mes documents\" 'a b'", "env": {"CLE": "1"}})).unwrap();
    let s = &r["mcpServers"]["fichiers"];
    assert_eq!(s["command"], "npx");
    assert_eq!(s["args"], json!(["-y", "serveur", "/home/moi/Mes documents", "a b"]));
    assert_eq!(s["env"]["CLE"], "1");
}

#[test]
fn les_erreurs_sont_refusees() {
    let web = |u: &str| json!({"type": "web", "url": u, "entetes": {}});
    for nom in ["", "a b", "../x", "é", "x__y"] {
        assert!(ajouter(json!({}), nom, &web("https://a.fr")).is_err(), "nom « {nom} »");
    }
    assert!(ajouter(json!({}), "x", &web("file:///etc/passwd")).is_err());
    assert!(ajouter(json!({}), "x", &json!({"type": "commande", "commande": "  "})).is_err());
    assert!(ajouter(json!({}), "x", &json!({"type": "commande", "commande": "npx \"pas fermé"})).is_err());
    assert!(ajouter(json!({}), "x", &json!({"type": "autre"})).is_err());
    let deja = json!({"mcpServers": {"x": {"httpUrl": "https://b.fr"}}});
    assert!(ajouter(deja, "x", &web("https://a.fr")).is_err(), "ne remplace pas un connecteur existant");
}

#[test]
fn la_liste_ne_montre_aucun_secret() {
    let r = json!({"mcpServers": {
        "exa": {"httpUrl": "https://mcp.exa.ai/mcp?exaApiKey=SECRET1", "headers": {"Authorization": "Bearer SECRET2"}},
        "local": {"command": "npx", "args": ["-y", "outil"], "env": {"CLE": "SECRET3"}}
    }, "mcp": {"excluded": ["local"]}});
    let l = lister(&r);
    assert_eq!(l.len(), 2);
    assert_eq!(l[0], json!({"nom": "exa", "type": "web", "detail": "https://mcp.exa.ai/mcp", "actif": true}));
    assert_eq!(l[1], json!({"nom": "local", "type": "commande", "detail": "npx -y outil", "actif": false}));
    assert!(!json!(l).to_string().contains("SECRET"));
}

#[test]
fn activer_couper_et_retirer() {
    let r = json!({"mcpServers": {"exa": {"httpUrl": "https://a.fr"}, "b": {"command": "b"}}});
    let r = activer(r, "exa", false).unwrap();
    assert_eq!(r["mcp"]["excluded"], json!(["exa"]));
    let r = activer(r, "exa", false).unwrap();
    assert_eq!(r["mcp"]["excluded"], json!(["exa"]), "pas de doublon");
    let r = activer(r, "exa", true).unwrap();
    assert_eq!(r["mcp"]["excluded"], json!([]));
    let r = retirer(activer(r, "b", false).unwrap(), "b").unwrap();
    assert!(r["mcpServers"].get("b").is_none());
    assert_eq!(r["mcp"]["excluded"], json!([]));
    assert!(retirer(r.clone(), "inconnu").is_err());
    assert!(activer(r, "inconnu", false).is_err());
}

#[test]
fn un_guillemet_dans_l_autre_reste_du_texte() {
    let r = ajouter(json!({}), "x", &json!({"type": "commande", "commande": r#"outil '{"a": 1}' "l'app" --vide "" fin"#})).unwrap();
    assert_eq!(r["mcpServers"]["x"]["args"], json!([r#"{"a": 1}"#, "l'app", "--vide", "", "fin"]));
}

//! Validation et configuration des profils d'IA compatibles OpenAI.
use serde_json::{json, Value};

/// Valide un profil d'IA. Renvoie une phrase claire en français en cas d'erreur.
pub fn valider(p: &Value) -> Result<(), String> {
    // id : 1 à 40 caractères, a-z 0-9 - uniquement
    let id = p.get("id").and_then(|v| v.as_str()).ok_or("id manquant")?;
    if id.len() < 1 || id.len() > 40 {
        return Err("id doit contenir entre 1 et 40 caractères".into());
    }
    if !id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') {
        return Err("id ne contient que des lettres minuscules, chiffres et tirets".into());
    }

    // nom et modele : non vides après suppression des espaces
    let nom = p.get("nom").and_then(|v| v.as_str()).ok_or("nom manquant")?;
    if nom.trim().is_empty() {
        return Err("nom ne peut pas être vide".into());
    }
    let modele = p.get("modele").and_then(|v| v.as_str()).ok_or("modele manquant")?;
    if modele.trim().is_empty() {
        return Err("modele ne peut pas être vide".into());
    }

    // url : http:// ou https:// suivi d'un nom de serveur
    let url = p.get("url").and_then(|v| v.as_str()).ok_or("url manquante")?;
    let sans_protocole = url.strip_prefix("https://").or_else(|| url.strip_prefix("http://"))
        .ok_or("url doit commencer par http:// ou https://")?;
    if sans_protocole.is_empty() || !sans_protocole.contains('/') && !sans_protocole.contains(':') {
        return Err("url doit contenir un nom de serveur et un chemin".into());
    }

    // contexte : entier entre 2048 et 2000000
    let contexte = p.get("contexte").ok_or("contexte manquant")?;
    let ctx = match contexte {
        Value::Number(n) => n.as_u64().ok_or("contexte doit être un entier positif")?,
        _ => return Err("contexte doit être un nombre entier".into()),
    };
    if ctx < 2048 || ctx > 2_000_000 {
        return Err("contexte doit être entre 2048 et 2000000".into());
    }

    Ok(())
}

/// Génère le fichier de réglages pour Qwen Code à partir d'un profil.
pub fn reglages_qwen(p: &Value) -> Value {
    let modele = p["modele"].as_str().unwrap_or("");
    let nom = p["nom"].as_str().unwrap_or("");
    let url = p["url"].as_str().unwrap_or("");
    let contexte = p["contexte"].as_i64().unwrap_or(0);
    let images = p["images"].as_bool().unwrap_or(false);

    Value::Object(serde_json::Map::from_iter([
        ("security".to_string(), json!({"auth":{"selectedType":"openai"}})),
        ("model".to_string(), json!({"name": modele})),
        ("modelProviders".to_string(), json!({"openai":[{
            "id": modele,
            "name": nom,
            "baseUrl": url,
            "envKey": "GRENCODE_CLE",
            "generationConfig": {
                "timeout": 1200000,
                "streamIdleTimeoutMs": 1200000,
                "maxRetries": 1,
                "contextWindowSize": contexte,
                "modalities": {"image": images},
                "samplingParams": {"max_tokens": contexte}
            }
        }]})),
    ]))
}

/// Extraire les id de la liste "data" d'une réponse /v1/models.
pub fn modeles_de(reponse: &Value) -> Vec<String> {
    reponse.get("data")
        .and_then(|d| d.as_array())
        .map(|arr| arr.iter()
            .filter_map(|v| v.get("id").and_then(|s| s.as_str()))
            .map(String::from)
            .collect())
        .unwrap_or_default()
}

#[cfg(test)]
#[path = "../../essais/ia.rs"]
mod essais;

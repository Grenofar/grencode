//! Validation et configuration des profils d'IA compatibles OpenAI.
use serde_json::{json, Value};
use std::fs;
use std::path::PathBuf;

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

    // url : http:// ou https:// suivi d'un nom de serveur non vide
    let url = p.get("url").and_then(|v| v.as_str()).ok_or("url manquante")?;
    let sans_protocole = url.strip_prefix("https://").or_else(|| url.strip_prefix("http://"))
        .ok_or("url doit commencer par http:// ou https://")?;
    // Le nom de serveur : ce qui vient après http:// et avant le premier / ou :
    let autorite = sans_protocole
        .find('/')
        .map(|i| &sans_protocole[..i])
        .or_else(|| sans_protocole.find(':').map(|i| &sans_protocole[..i]))
        .unwrap_or(sans_protocole);
    // Le nom de serveur est la partie avant le : (port), s'il y en a un
    let nom_serveur = autorite.split(':').next().unwrap_or(autorite);
    if nom_serveur.is_empty() {
        return Err("url doit contenir un nom de serveur".into());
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

    // champs facultatifs
    if p.get("commande").is_some_and(|c| !c.is_string()) { return Err("commande doit être un texte".into()); }
    if let Some(v) = p.get("verrou") {
        let bon = v.as_str().is_some_and(|v| (1..=40).contains(&v.len()) && !v.contains("..") && v.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || "-.".contains(c)));
        if !bon { return Err("verrou ne contient que des minuscules, chiffres, tirets et points".into()); }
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

/// Cherche un profil par son id dans etat.json.
pub fn trouver(id: &str) -> Result<Value, String> {
    let etat = crate::etat_lire();
    for prof in etat.get("ias").and_then(|v| v.as_array()).into_iter().flatten() {
        if prof.get("id").and_then(|v| v.as_str()) == Some(id) {
            valider(prof)?;
            return Ok(prof.clone());
        }
    }
    Err("IA introuvable : choisis-en une dans les paramètres.".into())
}

/// Lit la clé API stockée dans cles.json pour un id donné.
pub fn lire_cle(id: &str) -> Option<String> {
    fs::read_to_string(crate::donnees().join("cles.json"))
        .ok()
        .and_then(|c| serde_json::from_str::<Value>(&c).ok())
        .and_then(|v| v.get(id).and_then(|k| k.as_str().map(String::from)))
}

/// Écrit une clé API dans cles.json (atomique, droits 0o600).
#[tauri::command]
pub fn cle_ecrire(id: String, cle: String) -> Result<(), String> {
    use std::io::Write;
    use std::os::unix::fs::OpenOptionsExt;

    let chemin_cles = crate::donnees().join("cles.json");
    let chemin_tmp = chemin_cles.with_extension("json.tmp");

    let mut donnees: Value = fs::read_to_string(&chemin_cles)
        .ok()
        .and_then(|c| serde_json::from_str::<Value>(&c).ok())
        .filter(Value::is_object)
        .unwrap_or_else(|| json!({}));

    if cle.is_empty() {
        donnees.as_object_mut().unwrap().remove(&id);
    } else {
        donnees.as_object_mut().unwrap().insert(id.clone(), json!(cle));
    }

    let contenu = serde_json::to_string(&donnees).map_err(|e| e.to_string())?;
    let mut fichier = std::fs::OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .mode(0o600)
        .open(&chemin_tmp)
        .map_err(|e| e.to_string())?;
    fichier.write_all(contenu.as_bytes()).map_err(|e| e.to_string())?;
    drop(fichier);
    fs::rename(&chemin_tmp, &chemin_cles).map_err(|e| e.to_string())
}

/// Génère un fichier de réglages pour Qwen Code et renvoie son chemin.
pub fn preparer(p: &Value) -> Result<PathBuf, String> {
    let id = p.get("id").and_then(|v| v.as_str()).unwrap_or("default");
    let contenu = reglages_qwen(p);
    let chemin = crate::donnees().join(format!("qwen-{id}.json"));
    fs::write(&chemin, serde_json::to_string(&contenu).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    Ok(chemin)
}

/// Ce que répond le serveur d'une IA.
#[derive(Debug, PartialEq)]
pub enum Reponse { Prete, Charge, CleRefusee, Absente }

/// Demande la liste des modèles : c'est le seul appel que tous les serveurs compatibles OpenAI acceptent.
pub fn interroger(p: &Value) -> (Reponse, Vec<String>) {
    let url = format!("{}/models", p["url"].as_str().unwrap_or("").trim_end_matches('/'));
    let mut r = ureq::AgentBuilder::new().timeout(std::time::Duration::from_secs(2)).build().get(&url);
    if let Some(cle) = p["id"].as_str().and_then(lire_cle) {
        r = r.set("Authorization", &format!("Bearer {cle}"));
    }
    match r.call() {
        Ok(x) => (Reponse::Prete, x.into_json::<Value>().map(|v| modeles_de(&v)).unwrap_or_default()),
        Err(ureq::Error::Status(503, _)) => (Reponse::Charge, vec![]),
        Err(ureq::Error::Status(401 | 403, _)) => (Reponse::CleRefusee, vec![]),
        Err(_) => (Reponse::Absente, vec![]),
    }
}

/// Cherche les serveurs d'IA connus déjà lancés sur ce PC.
#[tauri::command(async)]
pub fn ia_detecter() -> Vec<Value> {
    let fils: Vec<_> = [("llama.cpp", 8080), ("Ollama", 11434), ("LM Studio", 1234), ("vLLM", 8000)].into_iter().map(|(nom, port)| {
        std::thread::spawn(move || {
            let url = format!("http://127.0.0.1:{port}/v1");
            match interroger(&json!({"url": url})) {
                (Reponse::Prete, m) if !m.is_empty() => Some(json!({"nom": nom, "url": url, "modeles": m})),
                _ => None,
            }
        })
    }).collect();
    fils.into_iter().filter_map(|f| f.join().ok().flatten()).collect()
}

/// Fait décrire une image par une IA qui sait les lire.
#[tauri::command(async)]
pub fn image_decrire(ia: String, chemin: String, question: String) -> Result<String, String> {
    let p = trouver(&ia)?;
    let genre = match chemin.rsplit('.').next().unwrap_or("").to_ascii_lowercase().as_str() { "png" => "png", "jpg" | "jpeg" => "jpeg", "webp" => "webp", "gif" => "gif", _ => return Err("Ce fichier n'est pas une image.".into()) };
    let octets = fs::read(&chemin).map_err(|_| "L'image est introuvable.")?;
    if octets.len() > 20_000_000 { return Err("L'image dépasse 20 Mo.".into()); }
    let consigne = format!("Regarde cette image et écris un compte rendu précis en français, pour un développeur qui ne la voit pas. Donne : le type d'image, les textes visibles recopiés exactement, la disposition, les couleurs importantes, et tout ce qui semble cassé ou mal placé. N'invente rien : ce qui est illisible, dis-le. 15 lignes au maximum. Sa question : « {} »", question.chars().take(600).collect::<String>());
    let mut corps = json!({"model": p["modele"], "max_tokens": 900, "temperature": 0.2, "chat_template_kwargs": {"enable_thinking": false},
        "messages": [{"role": "user", "content": [{"type": "image_url", "image_url": {"url": format!("data:image/{genre};base64,{}", crate::navigateur::base64(&octets))}}, {"type": "text", "text": consigne}]}]});
    let url = format!("{}/chat/completions", p["url"].as_str().unwrap_or("").trim_end_matches('/'));
    let envoyer = |c: &Value| {
        let mut r = ureq::post(&url).timeout(std::time::Duration::from_secs(420));
        if let Some(cle) = lire_cle(&ia) { r = r.set("Authorization", &format!("Bearer {cle}")); }
        r.send_json(c.clone())
    };
    let r = match envoyer(&corps) {
        // Certains serveurs refusent l'option propre à llama.cpp.
        Err(ureq::Error::Status(400 | 422, _)) => { corps.as_object_mut().unwrap().remove("chat_template_kwargs"); envoyer(&corps) }
        r => r,
    };
    let v: Value = r.map_err(|e| match e { ureq::Error::Status(n, _) => format!("L'IA n'a pas pu lire l'image (erreur {n}). Sait-elle vraiment lire les images ?"), _ => "L'IA n'a pas répondu pour cette image.".into() })?.into_json().map_err(|e| e.to_string())?;
    let t = v["choices"][0]["message"]["content"].as_str().unwrap_or("");
    let t = t.rsplit("</think>").next().unwrap_or(t).trim();
    if t.is_empty() { Err("L'IA n'a rien écrit sur cette image.".into()) } else { Ok(t.to_string()) }
}

#[cfg(test)]
#[path = "../../essais/ia.rs"]
mod essais;

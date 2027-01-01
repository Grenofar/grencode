//! Gestion des connecteurs MCP : ajouter, retirer, activer/couper, lister.
use serde_json::{json, Value};
use std::collections::HashSet;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::os::unix::fs::OpenOptionsExt;

/// Découpe une commande en mots, comme un terminal. Un guillemet ne se ferme qu'avec le même.
fn decouper(texte: &str) -> Result<Vec<String>, String> {
    let mut mots = Vec::new();
    let mut mot: Option<String> = None; // None : entre deux mots. Some("") : mot vide entre guillemets.
    let mut ouvert: Option<char> = None;
    for c in texte.chars() {
        match (c, ouvert) {
            (c, Some(o)) if c == o => ouvert = None,
            (c, Some(_)) => mot.get_or_insert_with(String::new).push(c),
            ('"' | '\'', None) => { ouvert = Some(c); mot.get_or_insert_with(String::new); }
            (c, None) if c.is_whitespace() => mots.extend(mot.take()),
            (c, None) => mot.get_or_insert_with(String::new).push(c),
        }
    }
    if ouvert.is_some() {
        return Err("guillemet non fermé".into());
    }
    mots.extend(mot);
    Ok(mots)
}

pub fn lire_reglages() -> Result<Value, String> {
    let contenu = match fs::read_to_string(crate::maison().join(".qwen/settings.json")) {
        Ok(v) => v,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(json!({})),
        Err(e) => return Err(e.to_string()),
    };
    match serde_json::from_str::<Value>(&contenu) {
        Ok(v) if v.is_object() => Ok(v),
        _ => Err("Le fichier ~/.qwen/settings.json est abîmé. Corrige-le d'abord : rien n'a été modifié.".into()),
    }
}

pub fn ecrire_reglages(r: &Value) -> Result<(), String> {
    let p = crate::maison().join(".qwen/settings.json");
    let sauve = crate::maison().join(".qwen/settings.json.avant-grencode");
    if p.exists() && !sauve.exists() {
        fs::copy(&p, &sauve).map_err(|e| e.to_string())?;
    }
    let tmp = crate::maison().join(".qwen/settings.json.grencode-tmp");
    let dossier = tmp.parent().unwrap();
    fs::create_dir_all(dossier).map_err(|e| e.to_string())?;
    let mut f = OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .mode(0o600)
        .open(&tmp)
        .map_err(|e| e.to_string())?;
    f.write_all(serde_json::to_string_pretty(r).map_err(|e| e.to_string())?.as_bytes()).map_err(|e| e.to_string())?;
    f.flush().map_err(|e| e.to_string())?;
    fs::rename(&tmp, &p).map_err(|e| e.to_string())
}

pub fn ajouter(reglages: Value, nom: &str, config: &Value) -> Result<Value, String> {
    if nom.is_empty() || nom.len() > 40 {
        return Err("nom invalide : 1 à 40 caractères".into());
    }
    for c in nom.chars() {
        if !c.is_ascii_alphanumeric() && c != '-' && c != '_' {
            return Err(format!("nom invalide : « {nom} »").into());
        }
    }
    if nom.contains("__") {
        return Err(format!("nom invalide : pas deux « _ » de suite dans « {nom} »").into());
    }

    let mut r = reglages;
    if r["mcpServers"].get(nom).is_some() {
        return Err(format!("le connecteur « {nom} » existe déjà").into());
    }

    let type_ = config["type"].as_str().ok_or("type manquant")?;
    match type_ {
        "web" => {
            let url = config["url"].as_str().ok_or("url manquante")?;
            if !url.starts_with("http://") && !url.starts_with("https://") {
                return Err("url invalide : http:// ou https:// requis".into());
            }
            let mut s = json!({"httpUrl": url});
            if let Some(entetes) = config.get("entetes") {
                if entetes.as_object().is_some_and(|o| !o.is_empty()) {
                    s["headers"] = entetes.clone();
                }
            }
            r["mcpServers"][nom] = s;
        }
        "commande" => {
            let cmd_texte = config["commande"].as_str().ok_or("commande manquante")?;
            if cmd_texte.trim().is_empty() {
                return Err("commande vide refusée".into());
            }
            let mots = decouper(cmd_texte)?;
            if mots.is_empty() {
                return Err("commande vide refusée".into());
            }
            let mut s = json!({"command": mots[0].as_str()});
            if mots.len() > 1 {
                s["args"] = json!(mots[1..]);
            }
            if let Some(env) = config.get("env") {
                if env.as_object().is_some_and(|o| !o.is_empty()) {
                    s["env"] = env.clone();
                }
            }
            r["mcpServers"][nom] = s;
        }
        _ => return Err(format!("type inconnu : « {type_} »").into()),
    }

    Ok(r)
}

pub fn retirer(reglages: Value, nom: &str) -> Result<Value, String> {
    let srv_obj = reglages
        .get("mcpServers")
        .and_then(|v| v.as_object())
        .ok_or("pas de mcpServers")?;
    if !srv_obj.contains_key(nom) {
        return Err(format!("le connecteur « {nom} » est inconnu").into());
    }

    let mut r = reglages;
    if let Some(o) = r["mcpServers"].as_object_mut() {
        o.remove(nom);
    }

    let excl: Vec<String> = r["mcp"]["excluded"]
        .as_array()
        .map(|a| a.iter().filter_map(|v| v.as_str().map(String::from)).collect())
        .unwrap_or_default();
    let coupes: Vec<Value> = excl.into_iter().filter(|n| n != nom).map(|s| json!(s)).collect();
    r["mcp"]["excluded"] = json!(coupes);

    Ok(r)
}

pub fn activer(reglages: Value, nom: &str, actif: bool) -> Result<Value, String> {
    let srv_obj = reglages
        .get("mcpServers")
        .and_then(|v| v.as_object())
        .ok_or("pas de mcpServers")?;
    if !srv_obj.contains_key(nom) {
        return Err(format!("le connecteur « {nom} » est inconnu").into());
    }

    let mut r = reglages;
    let mut coupes: Vec<Value> = r["mcp"]["excluded"]
        .as_array()
        .cloned()
        .unwrap_or_default();

    if actif {
        coupes.retain(|v| v.as_str() != Some(nom));
    } else {
        if !coupes.iter().any(|v| v.as_str() == Some(nom)) {
            coupes.push(json!(nom));
        }
    }
    r["mcp"]["excluded"] = json!(coupes);

    Ok(r)
}

pub fn lister(reglages: &Value) -> Vec<Value> {
    let serveurs = match reglages.get("mcpServers") {
        Some(v) => v,
        None => return vec![],
    };
    let excl: HashSet<&str> = reglages
        .get("mcp")
        .and_then(|m| m.get("excluded"))
        .and_then(|e| e.as_array())
        .map(|e| e.iter().filter_map(|v| v.as_str()).collect())
        .unwrap_or_default();

    let mut resultat = vec![];
    for (nom, srv) in serveurs.as_object().unwrap() {
        let type_ = if srv.get("command").is_none() { "web" } else { "commande" };
        let actif = !excl.contains(nom.as_str());
        let detail = match type_ {
            "web" => srv["httpUrl"]
                .as_str()
                .or(srv["url"].as_str())
                .unwrap_or("")
                .split('?')
                .next()
                .unwrap_or("")
                .to_string(),
            "commande" => {
                let cmd = srv["command"].as_str().unwrap_or("");
                let args = srv
                    .get("args")
                    .and_then(|a| a.as_array())
                    .map(|a| a.iter().filter_map(|v| v.as_str()).map(|s| format!(" {s}")).collect::<String>())
                    .unwrap_or_default();
                format!("{cmd}{args}")
            }
            _ => String::new(),
        };
        resultat.push(json!({
            "nom": nom,
            "type": type_,
            "detail": detail,
            "actif": actif
        }));
    }
    resultat
}

#[tauri::command]
pub fn mcp_lister() -> Result<Vec<Value>, String> {
    let r = lire_reglages()?;
    Ok(lister(&r))
}

#[tauri::command]
pub fn mcp_ajouter(nom: String, serveur: Value) -> Result<(), String> {
    let mut r = lire_reglages()?;
    r = ajouter(r, &nom, &serveur)?;
    ecrire_reglages(&r)
}

#[tauri::command]
pub fn mcp_retirer(nom: String) -> Result<(), String> {
    let mut r = lire_reglages()?;
    let srv_obj = r["mcpServers"].as_object().ok_or("pas de mcpServers")?;
    if !srv_obj.contains_key(nom.as_str()) {
        return Err(format!("le connecteur « {nom} » est inconnu").into());
    }
    r = retirer(r, &nom)?;
    ecrire_reglages(&r)
}

#[tauri::command]
pub fn mcp_activer(nom: String, actif: bool) -> Result<(), String> {
    let mut r = lire_reglages()?;
    let srv_obj = r["mcpServers"].as_object().ok_or("pas de mcpServers")?;
    if !srv_obj.contains_key(nom.as_str()) {
        return Err(format!("le connecteur « {nom} » est inconnu").into());
    }
    r = activer(r, &nom, actif)?;
    ecrire_reglages(&r)
}

#[cfg(test)]
#[path = "../../essais/mcp.rs"]
mod essais;

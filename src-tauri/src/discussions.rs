//! Lecture des discussions enregistrées par Qwen Code. Jamais d'écriture dans ses fichiers.
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;

fn fichiers() -> Vec<PathBuf> {
    let mut r = vec![];
    for p in fs::read_dir(crate::maison().join(".qwen/projects")).into_iter().flatten().flatten() {
        for f in fs::read_dir(p.path().join("chats")).into_iter().flatten().flatten() {
            if f.path().extension().is_some_and(|e| e == "jsonl") { r.push(f.path()); }
        }
    }
    r
}
fn date(p: &Path) -> (u64, u64) {
    fs::metadata(p).map(|m| (m.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64), m.len())).unwrap_or((0, 0))
}
fn textes(v: &Value) -> String {
    v["message"]["parts"].as_array().into_iter().flatten()
        .filter(|p| p["thought"] != true).filter_map(|p| p["text"].as_str()).collect::<Vec<_>>().join("\n")
}
fn humain(v: &Value) -> bool {
    v["type"] == "user" && v["provenance"] == "real_user" && matches!(v["subtype"].as_str(), None | Some("mid_turn_user_message"))
}
fn couper(s: &str, n: usize) -> String {
    match s.char_indices().nth(n) { Some((i, _)) => format!("{}\n… (coupé)", &s[..i]), None => s.to_string() }
}

type Fiche = Option<(String, String)>;
static CACHE: Mutex<Option<HashMap<PathBuf, Fiche>>> = Mutex::new(None);

/// Dossier et titre d'une discussion : les premières lignes suffisent.
fn fiche(p: &Path) -> Fiche {
    if let Some(f) = CACHE.lock().unwrap().get_or_insert_with(HashMap::new).get(p) { return f.clone(); }
    let mut r = None;
    for l in BufReader::new(fs::File::open(p).ok()?).lines().map_while(Result::ok).take(60) {
        let Ok(v) = serde_json::from_str::<Value>(&l) else { continue };
        if humain(&v) {
            let t = textes(&v);
            // Une conversation annexe n'a pas sa place dans la liste : dossier vide, donc jamais affichée.
            if t.starts_with("[Conversation annexe") { r = Some((String::new(), String::new())); break; }
            let t = t.rsplit("[Fin du compte rendu]").next().unwrap_or(&t).to_string();
            let t = t.lines().find(|l| !l.trim().is_empty()).unwrap_or("Sans titre").trim().chars().take(90).collect();
            r = Some((v["cwd"].as_str().unwrap_or("").to_string(), t));
            break;
        }
    }
    if r.is_some() { CACHE.lock().unwrap().as_mut().unwrap().insert(p.into(), r.clone()); }
    r
}

#[tauri::command(async)]
pub fn lister() -> Vec<Value> {
    fichiers().iter().filter_map(|p| {
        let (dossier, titre) = fiche(p)?;
        if !Path::new(&dossier).is_dir() { return None; }
        #[cfg(not(feature = "essai"))]
        if dossier.starts_with("/tmp/") { return None; } // essais jetables
        Some(json!({"id": p.file_stem()?.to_str()?, "dossier": dossier, "titre": titre, "date": date(p).0}))
    }).collect()
}

fn trouver(id: &str) -> Option<PathBuf> {
    fichiers().into_iter().find(|p| p.file_stem().is_some_and(|s| s == id))
}

#[tauri::command(async)]
pub fn lire(id: String) -> Result<Vec<Value>, String> {
    let p = trouver(&id).ok_or("Discussion introuvable")?;
    let lignes: Vec<Value> = fs::read_to_string(p).map_err(|e| e.to_string())?.lines().filter_map(|l| serde_json::from_str(l).ok()).collect();
    // Suit la branche active depuis la fin : les messages annulés ne réapparaissent pas.
    let index: HashMap<&str, usize> = lignes.iter().enumerate().filter_map(|(i, v)| Some((v["uuid"].as_str()?, i))).collect();
    let (mut ordre, mut vus, mut i) = (vec![], HashSet::new(), lignes.len().checked_sub(1));
    while let Some(k) = i {
        if !vus.insert(k) { break; }
        ordre.push(k);
        i = lignes[k]["parentUuid"].as_str().and_then(|u| index.get(u).copied());
    }
    ordre.reverse();
    Ok(ordre.into_iter().filter_map(|k| {
        let v = &lignes[k];
        let parts = || v["message"]["parts"].as_array().into_iter().flatten();
        match v["type"].as_str()? {
            "user" if humain(v) => Some(json!({"r": "u", "t": textes(v), "ts": v["timestamp"]})),
            "assistant" => {
                let blocs: Vec<Value> = parts().filter_map(|p| {
                    if let Some(f) = p.get("functionCall") {
                        return Some(json!({"k": "outil", "id": f["id"], "nom": f["name"], "args": f["args"]}));
                    }
                    let t = p["text"].as_str().filter(|t| !t.trim().is_empty())?;
                    Some(json!({"k": if p["thought"] == true { "pense" } else { "texte" }, "t": t}))
                }).collect();
                let u = &v["usageMetadata"];
                Some(json!({"r": "a", "blocs": blocs, "ts": v["timestamp"], "lus": u["promptTokenCount"], "ecrits": u["candidatesTokenCount"], "fenetre": v["contextWindowSize"]}))
            }
            "tool_result" => Some(json!({"r": "o", "ts": v["timestamp"], "res": parts().filter_map(|p| {
                let f = p.get("functionResponse")?;
                let r = &f["response"];
                let (t, ok) = match r["error"].as_str() { Some(e) => (e.to_string(), false), None => (r["output"].as_str().map_or_else(|| r.to_string(), String::from), true) };
                Some(json!({"id": f["id"], "ok": ok, "t": couper(&t, 6000)}))
            }).collect::<Vec<_>>()})),
            _ => None,
        }
    }).collect())
}

/// Une entrée par appel au modèle : date, écrits, lus, relus du cache, dossier.
#[tauri::command(async)]
pub fn consommation() -> Vec<Value> {
    let (mut r, mut vus) = (vec![], HashSet::new());
    for p in fichiers() {
        let Ok(f) = fs::File::open(&p) else { continue };
        for l in BufReader::new(f).lines().map_while(Result::ok) {
            if !l.contains("\"usageMetadata\"") { continue; }
            let Ok(v) = serde_json::from_str::<Value>(&l) else { continue };
            if v["type"] != "assistant" || !vus.insert(v["uuid"].as_str().unwrap_or("").to_string()) { continue; }
            let u = &v["usageMetadata"];
            r.push(json!([v["timestamp"], u["candidatesTokenCount"], u["promptTokenCount"], u["cachedContentTokenCount"], v["cwd"]]));
        }
    }
    r
}

/// Durée et vitesse de chaque demande, que Qwen Code n'enregistre pas.
#[tauri::command(async)]
pub fn mesure_ajouter(mesure: Value) -> Result<(), String> {
    fs::OpenOptions::new().create(true).append(true).open(crate::donnees().join("mesures.jsonl"))
        .and_then(|mut f| writeln!(f, "{mesure}")).map_err(|e| e.to_string())
}
#[tauri::command(async)]
pub fn mesures() -> Vec<Value> {
    fs::read_to_string(crate::donnees().join("mesures.jsonl")).unwrap_or_default().lines().filter_map(|l| serde_json::from_str(l).ok()).collect()
}

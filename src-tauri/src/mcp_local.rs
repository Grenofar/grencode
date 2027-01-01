//! Connecteurs MCP déjà déclarés sur ce PC par d'autres apps ou dans un dossier de projet : on les propose, la personne choisit.
//! Les clés restent entre Rust et les fichiers : l'interface ne reçoit que leur nom.
use crate::mcp::{ecrire_reglages, lire_reglages};
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};

/// Apps connues : nom affiché, fichier, et clé où sont rangés les connecteurs.
const APPS: [(&str, &str, &str); 7] = [
    ("Claude Desktop", ".config/Claude/claude_desktop_config.json", "mcpServers"),
    ("Claude Code", ".claude.json", "mcpServers"),
    ("Cursor", ".cursor/mcp.json", "mcpServers"),
    ("VS Code", ".config/Code/User/mcp.json", "servers"),
    ("Windsurf", ".codeium/windsurf/mcp_config.json", "mcpServers"),
    ("LM Studio", ".lmstudio/mcp.json", "mcpServers"),
    ("Gemini CLI", ".gemini/settings.json", "mcpServers"),
];

struct Local { nom: String, source: String, config: Value }

fn lire(f: &Path) -> Value { fs::read(f).ok().and_then(|o| serde_json::from_slice(&o).ok()).unwrap_or(Value::Null) }

/// Passe une déclaration d'une autre app au format de Qwen Code. « dossier » : là où la commande doit être lancée.
fn convertir(c: &Value, dossier: Option<&Path>) -> Option<Value> {
    if c["disabled"] == true { return None; }
    let plein = |v: &Value| v.as_object().is_some_and(|o| !o.is_empty()) || v.as_array().is_some_and(|a| !a.is_empty());
    let mut r = json!({});
    if let Some(cmd) = c["command"].as_str().filter(|t| !t.trim().is_empty()) {
        r["command"] = json!(cmd);
        for k in ["args", "env"] { if plein(&c[k]) { r[k] = c[k].clone(); } }
        if let Some(d) = c["cwd"].as_str().map(PathBuf::from).or(dossier.map(PathBuf::from)) { r["cwd"] = json!(d); }
    } else {
        let url = ["httpUrl", "url", "serverUrl"].iter().find_map(|k| c[*k].as_str()).filter(|u| u.starts_with("http://") || u.starts_with("https://"))?;
        r[if c["type"] == "sse" { "url" } else { "httpUrl" }] = json!(url);
        if plein(&c["headers"]) { r["headers"] = c["headers"].clone(); }
    }
    Some(r)
}
fn nom_propre(n: &str) -> String {
    let mut r = String::new();
    for c in n.chars() { let c = if c.is_ascii_alphanumeric() { c } else if c == '_' { '_' } else { '-' }; if !(matches!(c, '-' | '_') && r.ends_with(['-', '_'])) { r.push(c); } }
    let r: String = r.trim_matches(['-', '_']).chars().take(40).collect(); if r.is_empty() { "connecteur".into() } else { r }
}
/// Les dossiers où chercher un « .mcp.json » : deux niveaux sous Documents et les dossiers de projets courants.
fn projets(maison: &Path) -> Vec<PathBuf> {
    let sous = |d: &Path| -> Vec<PathBuf> { let mut l: Vec<_> = fs::read_dir(d).into_iter().flatten().flatten().filter(|e| !e.file_name().to_string_lossy().starts_with('.') && e.file_type().is_ok_and(|t| t.is_dir())).map(|e| e.path()).take(400).collect(); l.sort(); l };
    let mut r = vec![];
    for d in ["Documents", "Projets", "projets", "Projects", "projects", "dev", "code", "src"] { for a in sous(&maison.join(d)) { r.push(a.clone()); if a.file_name().is_some_and(|n| n != "node_modules") { r.extend(sous(&a)); } } }
    r
}
fn trouver(maison: &Path) -> Vec<Local> {
    let mut r: Vec<Local> = vec![];
    let mut prendre = |v: &Value, source: String, dossier: Option<&Path>| for (nom, c) in v.as_object().into_iter().flatten() {
        let Some(config) = convertir(c, dossier) else { continue };
        // Le même connecteur est souvent déclaré dans plusieurs apps : une seule proposition.
        if !r.iter().any(|x| meme(&x.config, &config)) { r.push(Local { nom: nom_propre(nom), source: source.clone(), config }); }
    };
    for (app, f, cle) in APPS { let v = lire(&maison.join(f)); prendre(&v[cle], app.into(), None); for (d, p) in v["projects"].as_object().into_iter().flatten() { prendre(&p["mcpServers"], app.into(), Some(Path::new(d))); } }
    for d in projets(maison) { let f = d.join(".mcp.json"); if f.is_file() { prendre(&lire(&f)["mcpServers"], format!("Dossier {}", d.file_name().unwrap_or_default().to_string_lossy()), Some(&d)); } }
    r
}
fn meme(a: &Value, b: &Value) -> bool {
    let adresse = |v: &Value| v["httpUrl"].as_str().or(v["url"].as_str()).map(|u| u.split('?').next().unwrap_or(u).trim_end_matches('/').to_string());
    let args = |v: &Value| v["args"].as_array().cloned().unwrap_or_default();
    match (a["command"].as_str(), b["command"].as_str()) { (Some(x), Some(y)) => x == y && args(a) == args(b), (None, None) => adresse(a).is_some() && adresse(a) == adresse(b), _ => false }
}
/// Ce qu'on montre : la commande, sans les clés qui s'y trouveraient.
fn montrer(c: &Value) -> String {
    if let Some(u) = c["httpUrl"].as_str().or(c["url"].as_str()) { return u.split('?').next().unwrap_or(u).to_string(); }
    let secret = |t: &str| { let t = t.to_ascii_lowercase(); ["key", "token", "secret", "password", "bearer", "cle"].iter().any(|m| t.contains(m)) };
    let (mut r, mut cacher) = (c["command"].as_str().unwrap_or("").to_string(), false);
    for a in c["args"].as_array().into_iter().flatten().filter_map(|a| a.as_str()) {
        r.push(' ');
        if cacher { r.push_str("•••"); cacher = false; continue; }
        match a.split_once('=') { Some((n, _)) if secret(n) => { r.push_str(n); r.push_str("=•••"); } _ if a.starts_with('-') && secret(a) => { r.push_str(a); cacher = true; } _ if a.len() >= 20 && !a.contains(['/', '.', ' ', '@']) => r.push_str("•••"), _ => r.push_str(a) }
    }
    r
}
fn introuvable(c: &Value, maison: &Path) -> bool {
    let Some(p) = c["command"].as_str() else { return false };
    if p.contains('/') { return !Path::new(c["cwd"].as_str().unwrap_or("/")).join(p).is_file(); }
    let plus = [".local/bin", ".local/node/bin", ".cargo/bin"].map(|d| maison.join(d));
    !std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default()).chain(plus).any(|d| d.join(p).is_file())
}
fn proposer(maison: &Path, reglages: &Value) -> Vec<Value> {
    let deja: Vec<&Value> = reglages["mcpServers"].as_object().into_iter().flatten().map(|x| x.1).collect();
    trouver(maison).iter().filter(|l| !deja.iter().any(|d| meme(d, &l.config)))
        .map(|l| json!({"nom": l.nom, "source": l.source, "detail": montrer(&l.config), "cles": l.config["env"].as_object().into_iter().flatten().chain(l.config["headers"].as_object().into_iter().flatten()).map(|x| x.0).collect::<Vec<_>>(), "introuvable": introuvable(&l.config, maison)})).collect()
}
fn prendre(maison: &Path, mut reglages: Value, nom: &str, source: &str, detail: &str) -> Result<(Value, String), String> {
    // « detail » garantit qu'on ajoute bien ce que la personne a lu, même si le fichier vient de changer.
    let l = trouver(maison).into_iter().find(|l| l.nom == nom && l.source == source && montrer(&l.config) == detail).ok_or("Ce connecteur a changé. Rouvre la page et réessaie.")?;
    let libre = |n: &str| reglages["mcpServers"].get(n).is_none();
    let nom = if libre(&l.nom) { l.nom } else { (2..100).map(|i| format!("{}-{i}", l.nom)).find(|n| libre(n)).ok_or("Trop de connecteurs portent ce nom.")? };
    if !reglages["mcpServers"].is_object() { reglages["mcpServers"] = json!({}); }
    reglages["mcpServers"][&nom] = l.config; Ok((reglages, nom))
}

#[tauri::command(async)]
pub fn mcp_locaux() -> Result<Vec<Value>, String> { Ok(proposer(&crate::maison(), &lire_reglages()?)) }
#[tauri::command(async)]
pub fn mcp_local_ajouter(nom: String, source: String, detail: String) -> Result<String, String> {
    let (r, nom) = prendre(&crate::maison(), lire_reglages()?, &nom, &source, &detail)?;
    ecrire_reglages(&r)?; Ok(nom)
}

#[cfg(test)]
#[path = "../../essais/mcp_local.rs"]
mod essais;

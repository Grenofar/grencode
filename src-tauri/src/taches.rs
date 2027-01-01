//! Commandes que l'IA laisse tourner en arrière-plan : suivi, sortie, sites ouverts et arrêt.
//! Qwen Code écrit une fiche et une sortie par commande dans ~/.qwen/tmp/<projet>/background-shells/<session>/.
use serde_json::{json, Value};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::AppHandle;

const SORTIE_MAX: u64 = 60_000;

fn base() -> PathBuf { crate::maison().join(".qwen/tmp") }
fn dossiers(base: &Path, session: &str) -> Vec<PathBuf> {
    if !crate::qwen::uuid_valide(session) { return vec![]; }
    fs::read_dir(base).into_iter().flatten().flatten().map(|d| d.path().join("background-shells").join(session)).filter(|d| d.is_dir()).collect()
}
fn id_valide(id: &str) -> bool { !id.is_empty() && id.len() < 60 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') }
fn fichier(base: &Path, session: &str, id: &str, ext: &str) -> Option<PathBuf> {
    if !id_valide(id) { return None; }
    dossiers(base, session).into_iter().map(|d| d.join(format!("shell-{id}.{ext}"))).find(|f| f.is_file())
}

/// Parent et groupe d'un programme. Un programme mort, même pas encore effacé, n'en a plus.
fn parente(pid: i32) -> Option<(i32, i32)> {
    let s = fs::read_to_string(format!("/proc/{pid}/stat")).ok()?;
    let mut c = s[s.rfind(')')? + 1..].split_whitespace();
    if matches!(c.next()?, "Z" | "X") { return None; }
    Some((c.next()?.parse().ok()?, c.next()?.parse().ok()?))
}
/// Vrai si ce programme a été lancé par « racine », directement ou non.
pub fn descend(mut pid: i32, racine: i32) -> bool {
    for _ in 0..40 {
        if pid == racine { return parente(pid).is_some(); }
        match parente(pid) { Some((p, _)) if p > 1 => pid = p, _ => return false }
    }
    false
}

/// Les fiches d'une session. « racine » est le Qwen Code de la session : sans lui, plus rien ne tourne.
fn fiches(base: &Path, session: &str, racine: Option<i32>) -> Vec<Value> {
    let mut r = vec![];
    for d in dossiers(base, session) {
        for f in fs::read_dir(d).into_iter().flatten().flatten() {
            let p = f.path();
            if p.extension().is_none_or(|e| e != "status") { continue; }
            let Some(v) = fs::read(&p).ok().and_then(|o| serde_json::from_slice::<Value>(&o).ok()) else { continue };
            let pid = v["pid"].as_i64().unwrap_or(0) as i32;
            let etat = match v["status"].as_str() {
                Some("running") if pid > 1 && racine.is_some_and(|q| descend(pid, q)) => "en cours",
                Some("completed") => "terminée",
                Some("failed") => "échec",
                _ => "arrêtée",
            };
            // Une fiche restée « running » après un arrêt brutal n'a pas de date de fin.
            let fin = if etat == "en cours" { Value::Null } else if v["endTime"].is_string() { v["endTime"].clone() } else { v["updatedAt"].clone() };
            let commande = v["command"].as_str().unwrap_or("");
            let titre = v["description"].as_str().filter(|t| !t.trim().is_empty()).unwrap_or(commande);
            r.push(json!({"id": v["id"], "etat": etat, "titre": titre, "commande": commande, "debut": v["startTime"], "fin": fin, "code": v["exitCode"], "pid": pid, "sites": []}));
        }
    }
    r.sort_by(|a, b| b["debut"].as_str().cmp(&a["debut"].as_str()));
    r.truncate(60);
    r
}
/// Reste-t-il une commande en route ? Dans ce cas, fermer Qwen Code l'arrêterait.
pub fn en_route(session: &str, racine: i32) -> bool {
    fiches(&base(), session, Some(racine)).iter().any(|t| t["etat"] == "en cours")
}

#[tauri::command(async)]
pub fn taches_lister(app: AppHandle, session: String) -> Vec<Value> {
    let racine = crate::qwen::pid(&app, &session);
    let mut l = fiches(&base(), &session, racine);
    if l.iter().any(|t| t["etat"] == "en cours") {
        let ports = crate::volet::ecoutes(|_| true);
        for t in l.iter_mut().filter(|t| t["etat"] == "en cours") {
            let pid = t["pid"].as_i64().unwrap_or(0) as i32;
            let mut s: Vec<u16> = ports.iter().filter(|(_, p, _)| descend(*p, pid)).map(|x| x.0).collect();
            s.sort_unstable(); s.dedup(); t["sites"] = json!(s);
        }
    }
    l
}

/// Retire les couleurs et les retours en arrière d'une sortie de terminal.
fn nettoyer(t: &str) -> String {
    let mut r = String::with_capacity(t.len()); let mut c = t.chars().peekable();
    while let Some(x) = c.next() {
        match x {
            '\u{1b}' => match c.peek() {
                Some('[') => { c.next(); while let Some(y) = c.next() { if ('@'..='~').contains(&y) { break; } } }
                Some(']') => { c.next(); while let Some(y) = c.next() { if y == '\u{7}' { break; } if y == '\u{1b}' { c.next(); break; } } }
                _ => { c.next(); }
            },
            '\r' => if c.peek() != Some(&'\n') { let n = r.rfind('\n').map_or(0, |i| i + 1); if c.peek().is_some() { r.truncate(n); } },
            '\u{8}' => { r.pop(); }
            x if x.is_control() && x != '\n' && x != '\t' => {}
            x => r.push(x),
        }
    }
    r
}
/// La fin de la sortie : c'est là que se trouvent l'adresse du site ou l'erreur.
fn fin_de(f: &Path) -> Result<String, String> {
    let mut f = File::open(f).map_err(|e| e.to_string())?;
    let n = f.metadata().map_err(|e| e.to_string())?.len();
    let coupe = n > SORTIE_MAX;
    if coupe { f.seek(SeekFrom::Start(n - SORTIE_MAX)).map_err(|e| e.to_string())?; }
    let mut o = vec![]; f.take(SORTIE_MAX).read_to_end(&mut o).map_err(|e| e.to_string())?;
    let t = nettoyer(&String::from_utf8_lossy(&o));
    Ok(if coupe { format!("… (début coupé)\n{}", t.split_once('\n').map_or(t.as_str(), |x| x.1)) } else { t })
}
#[tauri::command(async)]
pub fn tache_sortie(session: String, id: String) -> Result<String, String> {
    fin_de(&fichier(&base(), &session, &id, "output").ok_or("Cette tâche n'a pas de sortie.")?)
}

#[tauri::command(async)]
pub fn tache_arreter(app: AppHandle, session: String, id: String) -> Result<(), String> {
    let racine = crate::qwen::pid(&app, &session);
    let t = fiches(&base(), &session, racine).into_iter().find(|t| t["id"] == id.as_str()).ok_or("Tâche introuvable.")?;
    if t["etat"] != "en cours" { return Ok(()); }
    arreter(t["pid"].as_i64().unwrap_or(0) as i32)
}
/// Arrête la commande et tout ce qu'elle a lancé, d'abord poliment.
fn arreter(pid: i32) -> Result<(), String> {
    // Chaque commande a son propre groupe. Sinon, on ne touche qu'à elle : jamais au groupe de l'app.
    let cible = if parente(pid).is_some_and(|(_, g)| g == pid) { -pid } else { pid };
    unsafe { libc::kill(cible, libc::SIGTERM); }
    for i in 0..40 {
        std::thread::sleep(Duration::from_millis(100));
        if !vit(cible) { return Ok(()); }
        if i == 24 { unsafe { libc::kill(cible, libc::SIGKILL); } }
    }
    Err("La tâche ne s'arrête pas.".into())
}
/// Un programme, ou un groupe entier si le nombre est négatif. Les programmes morts non effacés ne comptent pas.
fn vit(cible: i32) -> bool {
    if cible > 0 { return parente(cible).is_some(); }
    fs::read_dir("/proc").into_iter().flatten().flatten().filter_map(|e| e.file_name().to_str()?.parse::<i32>().ok()).any(|p| parente(p).is_some_and(|(_, g)| g == -cible))
}

/// Ferme le Qwen Code d'une session au repos, avec tout ce qu'il surveille.
#[tauri::command(async)]
pub fn taches_arreter(app: AppHandle, session: String) -> Result<(), String> {
    crate::qwen::fermer_session(&app, &session)
}

#[cfg(test)]
#[path = "../../essais/taches.rs"]
mod essais;

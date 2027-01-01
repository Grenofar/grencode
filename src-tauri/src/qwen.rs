//! Dialogue avec Qwen Code : une ligne JSON par message, un processus par session active.
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet, VecDeque};
use std::io::{BufRead, BufReader, Write};
use std::os::unix::process::CommandExt;
use std::process::{Child, ChildStdin, Stdio};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

const CONSIGNE: &str = "GrenCode a un navigateur intégré, visible par la personne. Ses outils : mcp__navigateur__ouvrir, lire, cliquer, ecrire, defiler, naviguer, taille. Après avoir modifié une page web, lance son serveur en arrière-plan, ouvre-la et clique vraiment sur ce que tu as changé avant de dire que ça marche.";
/// L'IA écrit elle-même la suite probable : aucun appel en plus, donc rien à relire pour un modèle local.
const SUITE: &str = "\nTermine ta réponse finale par une ligne <suite>…</suite> : le message que la personne t'enverrait sûrement ensuite, écrit à sa place et avec ses mots, en 3 à 12 mots. GrenCode le lui propose dans sa barre de saisie et cache cette ligne : n'en parle jamais. Si tu lui as posé une question, écris sa réponse la plus probable. Si rien d'évident ne suit, n'écris pas cette ligne.";
const MODES: [&str; 5] = ["plan", "default", "auto-edit", "auto", "yolo"];
const REPOS: Duration = Duration::from_secs(45);

struct Proc {
    enfant: Child,
    entree: Option<ChildStdin>,
    occupe: bool,
    dernier: Instant,
    ia: String,
    mode: Arc<Mutex<String>>,
    veilles: HashSet<String>,
}
#[derive(Default)]
pub struct Sessions(Mutex<HashMap<String, Proc>>);

fn ecrire(p: &mut Proc, v: &Value) -> Result<(), String> {
    p.dernier = Instant::now();
    let e = p.entree.as_mut().ok_or("Session fermée")?;
    writeln!(e, "{v}").and_then(|_| e.flush()).map_err(|e| e.to_string())
}

pub fn uuid_valide(s: &str) -> bool {
    s.len() == 36 && s.chars().all(|c| c.is_ascii_hexdigit() || c == '-')
}

fn repondre_mcp(app: AppHandle, v: Value, c: crate::navigateur::Contexte) {
    std::thread::spawn(move || {
        let r = crate::navigateur::mcp(&app, &v["request"]["message"], &c);
        let rep = json!({"type":"control_response","response":{"subtype":"success","request_id":v["request_id"],"response":{"subtype":"mcp_message","mcp_response":r}}});
        if let Some(p) = app.state::<Sessions>().0.lock().unwrap().get_mut(&c.session) { let _ = ecrire(p, &rep); }
    });
}

/// Cherche Qwen Code là où npm l'installe d'habitude, puis dans le terminal de la personne.
fn programme_qwen() -> Result<std::path::PathBuf, String> {
    if let Ok(q) = std::env::var("GRENCODE_QWEN") { return Ok(q.into()); }
    let m = crate::maison();
    let mut lieux: Vec<std::path::PathBuf> = [".local/node/bin", ".npm-global/bin", ".local/bin", ".volta/bin", ".bun/bin"].iter().map(|d| m.join(d)).collect();
    lieux.extend(std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default()));
    lieux.push("/usr/local/bin".into());
    if let Some(q) = lieux.into_iter().map(|d| d.join("qwen")).find(|q| q.is_file()) { return Ok(q); }
    let r = crate::commande("bash").args(["-lic", "command -v qwen"]).stdin(Stdio::null()).stderr(Stdio::null()).output();
    r.ok().and_then(|o| String::from_utf8_lossy(&o.stdout).lines().last().map(|l| std::path::PathBuf::from(l.trim()))).filter(|q| q.is_file())
        .ok_or_else(|| "Qwen Code est introuvable. Installe Node.js 22, puis lance dans un terminal : npm install -g @qwen-code/qwen-code".into())
}

/// La conversation annexe lit le projet et ne change rien : toute demande d'autorisation est refusée ici.
fn refuser(app: &AppHandle, id: &str, v: &Value) {
    let rep = json!({"type":"control_response","response":{"subtype":"success","request_id":v["request_id"],"response":{"behavior":"deny","message":"Conversation annexe : tu peux seulement lire les fichiers du projet. Réponds avec ce que tu sais, sans réessayer."}}});
    if let Some(p) = app.state::<Sessions>().0.lock().unwrap().get_mut(id) { let _ = ecrire(p, &rep); }
}

fn lancer(app: &AppHandle, id: &str, dossier: &str, reprise: bool, mode: &str, ia: &str, annexe: bool) -> Result<Proc, String> {
    if !uuid_valide(id) {
        return Err("Identifiant de session invalide".into());
    }
    if !MODES.contains(&mode) {
        return Err("Mode inconnu".into());
    }
    if !std::path::Path::new(dossier).is_dir() {
        return Err(format!("Dossier introuvable : {dossier}"));
    }
    let prof = crate::ia::trouver(ia)?;
    let modele = prof["modele"].as_str().unwrap_or("qwen3.6-35b-local").to_string();
    let chemin_reglages = crate::ia::preparer(&prof)?;
    let programme = programme_qwen()?;
    // Node est souvent dans le même dossier que Qwen Code, et absent du PATH d'une app lancée depuis un menu.
    let m = crate::maison();
    let chemin = format!(
        "{}:{1}/.local/bin:{1}/.cargo/bin:{2}",
        programme.parent().unwrap_or(std::path::Path::new("/usr/bin")).display(), m.display(),
        std::env::var("PATH").unwrap_or_default()
    );
    let mut c = crate::commande(&programme);
    c.args(["--input-format", "stream-json", "--output-format", "stream-json", "--include-partial-messages"])
        .args(["--approval-mode", mode, "--channel", "desktop"])
        .args(["-m", &modele])
        .arg("--include-directories").arg(crate::donnees().join("images"))
        .args(["--append-system-prompt", &if crate::etat_lire()["suites"] == false { CONSIGNE.to_string() } else { format!("{CONSIGNE}{SUITE}") }])
        .args([if reprise { "--resume" } else { "--session-id" }, id]);
    let cle = crate::ia::lire_cle(ia).unwrap_or_else(|| "local".to_string());
    let _ = std::fs::create_dir_all(crate::donnees().join("images"));
    let mut enfant = c
        .env("PATH", chemin)
        .env("QWEN_CODE_SYSTEM_SETTINGS_PATH", chemin_reglages.to_string_lossy().into_owned())
        .env("GRENCODE_CLE", cle)
        .current_dir(dossier)
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped())
        .process_group(0)
        .spawn()
        .map_err(|e| format!("Qwen Code ne démarre pas : {e}"))?;
    let entree = enfant.stdin.take();
    let (sortie, erreurs) = (enfant.stdout.take().unwrap(), enfant.stderr.take().unwrap());

    let fin_err = Arc::new(Mutex::new(VecDeque::<String>::new()));
    let fe = fin_err.clone();
    std::thread::spawn(move || {
        for l in BufReader::new(erreurs).lines().map_while(Result::ok) {
            let mut f = fe.lock().unwrap();
            if f.len() >= 12 { f.pop_front(); }
            f.push_back(l);
        }
    });
    let (tx, rx) = mpsc::channel::<String>();
    let (app_nav, id_nav, images) = (app.clone(), id.to_string(), prof["images"] == true);
    let mode_actuel = Arc::new(Mutex::new(mode.to_string()));
    let mode_nav = mode_actuel.clone();
    std::thread::spawn(move || {
        for l in BufReader::new(sortie).lines().map_while(Result::ok) {
            if l.starts_with("{\"type\":\"system\"") {
                // Une tâche de fond peut réveiller l'IA : chaque réponse commence par « init ».
                if l.starts_with("{\"type\":\"system\",\"subtype\":\"init\"") {
                    if let Some(p) = app_nav.state::<Sessions>().0.lock().unwrap().get_mut(&id_nav) { p.occupe = true; }
                }
                if !l.starts_with("{\"type\":\"system\",\"subtype\":\"task_") { continue; }
                if let Ok(v) = serde_json::from_str::<Value>(&l) { suivre_veille(&app_nav, &id_nav, &v); }
            }
            if annexe && l.starts_with("{\"type\":\"control_request\"") {
                if let Ok(v) = serde_json::from_str::<Value>(&l) { refuser(&app_nav, &id_nav, &v); }
                continue;
            }
            // Outils du navigateur intégré : l'app y répond elle-même.
            if l.starts_with("{\"type\":\"control_request\"") && l.contains("\"mcp_message\"") {
                if let Ok(v) = serde_json::from_str::<Value>(&l) { repondre_mcp(app_nav.clone(), v, crate::navigateur::Contexte { session: id_nav.clone(), mode: mode_nav.lock().unwrap().clone(), images }); continue; }
            }
            if tx.send(l).is_err() { break; }
        }
    });
    // Regroupe les morceaux par 50 ms : l'interface se redessine moins souvent.
    let (app, id, pid) = (app.clone(), id.to_string(), enfant.id());
    std::thread::spawn(move || {
        while let Ok(l) = rx.recv() {
            let mut lot = vec![l];
            let t = Instant::now();
            while let Some(r) = Duration::from_millis(50).checked_sub(t.elapsed()) {
                match rx.recv_timeout(r) { Ok(l) => lot.push(l), Err(_) => break }
            }
            if let Some(p) = app.state::<Sessions>().0.lock().unwrap().get_mut(&id).filter(|p| p.enfant.id() == pid) {
                p.dernier = Instant::now();
                if lot.iter().any(|l| l.starts_with("{\"type\":\"result\"")) { p.occupe = false; }
            }
            let _ = app.emit("qwen", json!({"session": id, "lignes": lot}));
        }
        let mut code = None;
        let s = app.state::<Sessions>();
        let mut m = s.0.lock().unwrap();
        if m.get(&id).is_some_and(|p| p.enfant.id() == pid) {
            code = m.remove(&id).and_then(|mut p| { drop(p.entree.take()); p.enfant.wait().ok() }).and_then(|s| s.code());
        }
        drop(m);
        let err: Vec<String> = fin_err.lock().unwrap().iter().cloned().collect();
        let _ = app.emit("qwen", json!({"session": id, "fin": true, "code": code, "erreur": err.join("\n")}));
    });
    Ok(Proc { enfant, entree, occupe: false, dernier: Instant::now(), ia: ia.to_string(), mode: mode_actuel, veilles: HashSet::new() })
}

/// Ferme proprement un processus : fin d'entrée, puis arrêt du groupe s'il traîne.
fn fermer(mut p: Proc) {
    drop(p.entree.take());
    let pid = p.enfant.id() as i32;
    for _ in 0..30 {
        if let Ok(Some(_)) = p.enfant.try_wait() { return; }
        std::thread::sleep(Duration::from_millis(100));
    }
    unsafe { libc::kill(-pid, libc::SIGTERM); }
    let _ = p.enfant.wait();
}

/// Retient les surveillances en cours : tant qu'il en reste une, Qwen Code ne doit pas se fermer.
fn suivre_veille(app: &AppHandle, session: &str, v: &Value) {
    let Some(t) = v["data"]["task_id"].as_str().filter(|t| t.starts_with("mon_")) else { return };
    if let Some(p) = app.state::<Sessions>().0.lock().unwrap().get_mut(session) {
        if v["subtype"] == "task_started" || v["data"]["status"] == "running" { p.veilles.insert(t.into()); } else { p.veilles.remove(t); }
    }
}
/// Le programme de Qwen Code pour cette session, s'il est ouvert.
pub fn pid(app: &AppHandle, session: &str) -> Option<i32> {
    app.state::<Sessions>().0.lock().unwrap().get(session).map(|p| p.enfant.id() as i32)
}
/// Ferme une session au repos. La discussion reste enregistrée et reprend au prochain message.
pub fn fermer_session(app: &AppHandle, session: &str) -> Result<(), String> {
    let s = app.state::<Sessions>();
    let mut m = s.0.lock().unwrap();
    if m.get(session).is_some_and(|p| p.occupe) { return Err("Arrête d'abord la réponse en cours.".into()); }
    let p = m.remove(session); drop(m);
    if let Some(p) = p { fermer(p); }
    Ok(())
}
fn changer_mode(p: &mut Proc, mode: &str) -> Result<(), String> {
    *p.mode.lock().unwrap() = mode.into();
    ecrire(p, &json!({"type":"control_request","request_id":"mode","request":{"subtype":"set_permission_mode","mode":mode}}))
}

#[tauri::command(async)]
pub fn envoyer(app: AppHandle, s: State<Sessions>, session: String, dossier: String, texte: String, reprise: bool, mode: String, ia: String, annexe: Option<bool>) -> Result<(), String> {
    let annexe = annexe.unwrap_or(false);
    let mode = if annexe { "default".to_string() } else { mode };
    let mut m = s.0.lock().unwrap();
    // Une autre IA demande un nouveau Qwen Code. Un autre mode, non : le relancer arrêterait les tâches de fond.
    if m.get(&session).is_some_and(|p| !p.occupe && p.ia != ia) {
        let p = m.remove(&session).unwrap();
        drop(m);
        fermer(p);
        m = s.0.lock().unwrap();
    }
    if !m.contains_key(&session) {
        let mut p = lancer(&app, &session, &dossier, reprise, &mode, &ia, annexe)?;
        let serveurs = if annexe { json!({}) } else { json!({"navigateur":{"name":"navigateur"}}) };
        ecrire(&mut p, &json!({"type":"control_request","request_id":"init","request":{"subtype":"initialize","sdkMcpServers":serveurs}}))?;
        m.insert(session.clone(), p);
    }
    let p = m.get_mut(&session).unwrap();
    if *p.mode.lock().unwrap() != mode {
        if !MODES.contains(&mode.as_str()) { return Err("Mode inconnu".into()); }
        changer_mode(p, &mode)?;
    }
    p.occupe = true;
    ecrire(p, &json!({"type":"user","session_id":session,"parent_tool_use_id":null,"message":{"role":"user","content":texte}}))
}

/// Réponse à une autorisation, interruption ou changement de mode.
#[tauri::command(async)]
pub fn controler(s: State<Sessions>, session: String, message: Value) -> Result<(), String> {
    if !matches!(message["type"].as_str(), Some("control_response" | "control_request")) {
        return Err("Message refusé".into());
    }
    match s.0.lock().unwrap().get_mut(&session) {
        Some(p) => {
            let r = &message["request"];
            if r["subtype"] == "set_permission_mode" { if let Some(m) = r["mode"].as_str() { *p.mode.lock().unwrap() = m.into(); } }
            ecrire(p, &message)
        }
        None => Err("Cette session n'est plus active.".into()),
    }
}

/// Ferme les sessions au repos pour rendre la mémoire de Node, sauf si une tâche de fond tourne encore.
pub fn surveiller(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(5));
        let s = app.state::<Sessions>();
        for (id, p) in s.0.lock().unwrap().iter_mut() {
            if p.occupe || p.entree.is_none() || p.dernier.elapsed() <= REPOS { continue; }
            if p.veilles.is_empty() && !crate::taches::en_route(id, p.enfant.id() as i32) { p.entree.take(); }
        }
    });
}

pub fn tout_fermer(app: &AppHandle) {
    let ps: Vec<Proc> = app.state::<Sessions>().0.lock().unwrap().drain().map(|x| x.1).collect();
    let fils: Vec<_> = ps.into_iter().map(|p| std::thread::spawn(|| fermer(p))).collect();
    for f in fils { let _ = f.join(); }
}

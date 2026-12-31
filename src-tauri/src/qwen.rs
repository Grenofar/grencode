//! Dialogue avec Qwen Code : une ligne JSON par message, un processus par session active.
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::io::{BufRead, BufReader, Write};
use std::os::unix::process::CommandExt;
use std::process::{Child, ChildStdin, Stdio};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

const REPOS: Duration = Duration::from_secs(45);

struct Proc {
    enfant: Child,
    entree: Option<ChildStdin>,
    occupe: bool,
    dernier: Instant,
    reglages: (String, String),
}
#[derive(Default)]
pub struct Sessions(Mutex<HashMap<String, Proc>>);

fn ecrire(p: &mut Proc, v: &Value) -> Result<(), String> {
    p.dernier = Instant::now();
    let e = p.entree.as_mut().ok_or("Session fermée")?;
    writeln!(e, "{v}").and_then(|_| e.flush()).map_err(|e| e.to_string())
}

fn uuid_valide(s: &str) -> bool {
    s.len() == 36 && s.chars().all(|c| c.is_ascii_hexdigit() || c == '-')
}

fn lancer(app: &AppHandle, id: &str, dossier: &str, reprise: bool, mode: &str, ia: &str) -> Result<Proc, String> {
    if !uuid_valide(id) {
        return Err("Identifiant de session invalide".into());
    }
    if !["plan", "default", "auto-edit", "auto", "yolo"].contains(&mode) {
        return Err("Mode inconnu".into());
    }
    if !std::path::Path::new(dossier).is_dir() {
        return Err(format!("Dossier introuvable : {dossier}"));
    }
    let prof = crate::ia::trouver(ia)?;
    let modele = prof["modele"].as_str().unwrap_or("qwen3.6-35b-local").to_string();
    let chemin_reglages = crate::ia::preparer(&prof)?;
    let m = crate::maison();
    let chemin = format!(
        "{0}/.local/node/bin:{0}/.local/bin:{0}/.cargo/bin:{1}",
        m.display(),
        std::env::var("PATH").unwrap_or_default()
    );
    let mut c = crate::commande(std::env::var("GRENCODE_QWEN").map(Into::into).unwrap_or(m.join(".local/node/bin/qwen")));
    c.args(["--input-format", "stream-json", "--output-format", "stream-json", "--include-partial-messages"])
        .args(["--approval-mode", mode, "--channel", "desktop"])
        .args(["-m", &modele])
        .arg("--include-directories").arg(crate::donnees().join("images"))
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
    std::thread::spawn(move || {
        for l in BufReader::new(sortie).lines().map_while(Result::ok) {
            if l.starts_with("{\"type\":\"system\"") { continue; }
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
    Ok(Proc { enfant, entree, occupe: false, dernier: Instant::now(), reglages: (mode.into(), ia.to_string()) })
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

#[tauri::command(async)]
pub fn envoyer(app: AppHandle, s: State<Sessions>, session: String, dossier: String, texte: String, reprise: bool, mode: String, ia: String) -> Result<(), String> {
    let mut m = s.0.lock().unwrap();
    let reglages = (mode.clone(), ia.clone());
    if m.get(&session).is_some_and(|p| !p.occupe && p.reglages != reglages) {
        let p = m.remove(&session).unwrap();
        drop(m);
        fermer(p);
        m = s.0.lock().unwrap();
    }
    if !m.contains_key(&session) {
        let mut p = lancer(&app, &session, &dossier, reprise, &mode, &ia)?;
        ecrire(&mut p, &json!({"type":"control_request","request_id":"init","request":{"subtype":"initialize"}}))?;
        m.insert(session.clone(), p);
    }
    let p = m.get_mut(&session).unwrap();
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
        Some(p) => ecrire(p, &message),
        None => Err("Cette session n'est plus active.".into()),
    }
}

/// Ferme les sessions au repos pour rendre la mémoire de Node.
pub fn surveiller(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(5));
        let s = app.state::<Sessions>();
        for p in s.0.lock().unwrap().values_mut() {
            if !p.occupe && p.dernier.elapsed() > REPOS { p.entree.take(); }
        }
    });
}

pub fn tout_fermer(app: &AppHandle) {
    let ps: Vec<Proc> = app.state::<Sessions>().0.lock().unwrap().drain().map(|x| x.1).collect();
    let fils: Vec<_> = ps.into_iter().map(|p| std::thread::spawn(|| fermer(p))).collect();
    for f in fils { let _ = f.join(); }
}

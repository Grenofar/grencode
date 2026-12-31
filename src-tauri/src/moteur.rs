//! Démarrage et arrêt du modèle local, mémoire utilisée.
use serde_json::{json, Value};
use std::fs::{File, OpenOptions};
use std::io::{Read, Write};
use std::net::TcpStream;
use std::os::fd::AsRawFd;
use std::os::unix::process::CommandExt;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;
use tauri::State;

/// Verrou partagé avec `ia-code` : le modèle reste chargé tant qu'une fenêtre le garde.
#[derive(Default)]
pub struct Moteur(Mutex<Option<File>>);

fn journal() -> std::path::PathBuf { crate::maison().join(".cache/ia-serveur.log") }
fn verrou() -> String {
    let d = std::env::var("XDG_RUNTIME_DIR").unwrap_or_else(|_| crate::maison().join(".cache").display().to_string());
    format!("{d}/ia-code.verrou")
}

fn http(chemin: &str) -> Option<String> {
    let mut s = TcpStream::connect_timeout(&"127.0.0.1:8089".parse().unwrap(), Duration::from_millis(300)).ok()?;
    s.set_read_timeout(Some(Duration::from_millis(1500))).ok()?;
    write!(s, "GET {chemin} HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n").ok()?;
    let mut r = String::new();
    s.read_to_string(&mut r).ok()?;
    let (tete, corps) = r.split_once("\r\n\r\n")?;
    tete.lines().next()?.contains(" 200").then(|| corps.to_string())
}

#[tauri::command(async)]
pub fn moteur_etat() -> Value {
    if http("/health").is_none() {
        let charge = TcpStream::connect_timeout(&"127.0.0.1:8089".parse().unwrap(), Duration::from_millis(300)).is_ok();
        return json!({"etat": if charge { "charge" } else { "arrete" }});
    }
    let p: Value = http("/props").and_then(|c| serde_json::from_str(&c).ok()).unwrap_or_default();
    let modele = p["model_path"].as_str().unwrap_or("");
    let mode = if modele.contains("REAP") { "rapide" } else if p["modalities"]["vision"] == true { "images" } else { "normal" };
    json!({"etat": "pret", "mode": mode, "contexte": p["default_generation_settings"]["n_ctx"]})
}

#[tauri::command(async)]
pub fn moteur_demarrer(m: State<Moteur>, mode: String) -> Result<Value, String> {
    let mut garde = m.0.lock().unwrap();
    let f = OpenOptions::new().create(true).truncate(false).write(true).open(verrou()).map_err(|e| e.to_string())?;
    if unsafe { libc::flock(f.as_raw_fd(), libc::LOCK_SH | libc::LOCK_NB) } != 0 {
        return Err("Le modèle est en train de s'arrêter. Réessaie dans quelques secondes.".into());
    }
    if TcpStream::connect_timeout(&"127.0.0.1:8089".parse().unwrap(), Duration::from_millis(300)).is_ok() {
        *garde = Some(f);
        return Ok(json!({"deja": true}));
    }
    let _ = std::fs::create_dir_all(crate::maison().join(".cache"));
    let log = File::create(journal()).map_err(|e| e.to_string())?;
    let mut c = crate::commande(crate::maison().join(".local/bin/ia-serveur"));
    match mode.as_str() {
        "rapide" => { c.env("IA_MODE", "rapide"); }
        "images" => { c.env("IA_VISION", "1").env("IA_CONTEXTE", "65536"); }
        "leger" => { c.env("IA_CONTEXTE", "65536"); }
        _ => {}
    }
    let mut enfant = c
        .stdin(Stdio::null()).stdout(log.try_clone().map_err(|e| e.to_string())?).stderr(log)
        .process_group(0).spawn().map_err(|e| format!("ia-serveur ne démarre pas : {e}"))?;
    let pid = enfant.id().to_string();
    std::thread::spawn(move || enfant.wait());
    // Gardien : arrête le modèle quand plus personne ne tient le verrou, même si l'app plante.
    let mut g = crate::commande("bash")
        .args(["-c", r#"trap "" HUP; flock -x "$1" true; grep -qa llama-server "/proc/$2/cmdline" && kill "$2""#, "_", &verrou(), &pid])
        .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
        .process_group(0).spawn().map_err(|e| e.to_string())?;
    std::thread::spawn(move || g.wait());
    *garde = Some(f);
    Ok(json!({"deja": false}))
}

/// Rend le verrou. Le gardien arrête le modèle si aucun terminal ne l'utilise.
#[tauri::command(async)]
pub fn moteur_arreter(m: State<Moteur>) -> bool {
    m.0.lock().unwrap().take();
    for _ in 0..40 {
        if TcpStream::connect_timeout(&"127.0.0.1:8089".parse().unwrap(), Duration::from_millis(200)).is_err() { return true; }
        std::thread::sleep(Duration::from_millis(200));
    }
    false
}

fn pss(pid: u32) -> u64 {
    std::fs::read_to_string(format!("/proc/{pid}/smaps_rollup")).ok()
        .and_then(|t| t.lines().find(|l| l.starts_with("Pss:")).and_then(|l| l.split_whitespace().nth(1)?.parse().ok()))
        .unwrap_or(0)
}

#[tauri::command(async)]
pub fn memoire() -> Value {
    let mut procs = vec![];
    for e in std::fs::read_dir("/proc").into_iter().flatten().flatten() {
        let Some(pid) = e.file_name().to_str().and_then(|s| s.parse::<u32>().ok()) else { continue };
        let Ok(t) = std::fs::read_to_string(e.path().join("stat")) else { continue };
        let (Some(a), Some(b)) = (t.find('('), t.rfind(')')) else { continue };
        let ppid: u32 = t[b + 1..].split_whitespace().nth(1).and_then(|x| x.parse().ok()).unwrap_or(0);
        procs.push((pid, ppid, t[a + 1..b].to_string()));
    }
    let moi = std::process::id();
    let (mut app, mut node, mut file) = (pss(moi), 0, vec![(moi, false)]);
    while let Some((parent, sous_node)) = file.pop() {
        for (pid, _, nom) in procs.iter().filter(|p| p.1 == parent) {
            if nom.starts_with("llama") || nom.starts_with("flock") { continue; }
            let n = sous_node || nom.contains("node") || nom.contains("qwen");
            if n { node += pss(*pid) } else { app += pss(*pid) }
            file.push((*pid, n));
        }
    }
    let modele = procs.iter().filter(|p| p.2.starts_with("llama-server"))
        .map(|p| std::fs::read_to_string(format!("/proc/{}/status", p.0)).ok()
            .and_then(|t| t.lines().find(|l| l.starts_with("VmRSS")).and_then(|l| l.split_whitespace().nth(1)?.parse::<u64>().ok())).unwrap_or(0))
        .sum::<u64>();
    let mi = std::fs::read_to_string("/proc/meminfo").unwrap_or_default();
    let champ = |n: &str| mi.lines().find(|l| l.starts_with(n)).and_then(|l| l.split_whitespace().nth(1)?.parse::<u64>().ok()).unwrap_or(0);
    let gpu = Command::new("nvidia-smi").args(["--query-gpu=memory.used,memory.total", "--format=csv,noheader,nounits"]).output().ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().split(", ").filter_map(|x| x.parse::<u64>().ok()).collect::<Vec<_>>());
    json!({"app": app / 1024, "node": node / 1024, "modele": modele / 1024, "total": champ("MemTotal") / 1024, "libre": champ("MemAvailable") / 1024, "gpu": gpu})
}

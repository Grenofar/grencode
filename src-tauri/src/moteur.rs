//! Démarrage et arrêt de l'IA locale, mémoire utilisée.
use crate::ia::{self, Reponse};
use serde_json::{json, Value};
use std::fs::{File, OpenOptions};
use std::os::fd::AsRawFd;
use std::os::unix::process::CommandExt;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;
use tauri::State;

/// Le verrou de l'IA lancée, et son id. Le serveur reste chargé tant qu'un programme garde ce verrou.
#[derive(Default)]
pub struct Moteur(Mutex<Option<(File, String)>>);

fn journal() -> std::path::PathBuf { crate::donnees().join("serveur.log") }
fn verrou(p: &Value) -> String {
    let d = std::env::var("XDG_RUNTIME_DIR").unwrap_or_else(|_| crate::donnees().display().to_string());
    let nom = p["verrou"].as_str().map(String::from).unwrap_or_else(|| format!("grencode-{}.verrou", p["id"].as_str().unwrap_or("ia")));
    format!("{d}/{nom}")
}
fn commande_de(p: &Value) -> Option<&str> { p["commande"].as_str().map(str::trim).filter(|c| !c.is_empty()) }
fn sur_ce_pc(p: &Value) -> bool {
    let u = p["url"].as_str().unwrap_or("");
    ["http://127.0.0.1", "http://localhost", "http://[::1]"].iter().any(|d| u.starts_with(d))
}

/// Contexte réel annoncé par llama.cpp. Les autres serveurs ne le donnent pas.
fn contexte_reel(p: &Value) -> Option<u64> {
    if !sur_ce_pc(p) { return None; }
    let base = p["url"].as_str()?.trim_end_matches('/').trim_end_matches("/v1");
    let v: Value = ureq::get(&format!("{base}/props")).timeout(Duration::from_secs(1)).call().ok()?.into_json().ok()?;
    v["default_generation_settings"]["n_ctx"].as_u64()
}

#[tauri::command(async)]
pub fn moteur_etat(m: State<Moteur>, ia: String) -> Value {
    let lance = m.0.lock().unwrap().as_ref().map(|x| x.1.clone());
    let Ok(p) = ia::trouver(&ia) else { return json!({"etat": "aucune", "lance": lance}) };
    let etat = match ia::interroger(&p).0 { Reponse::Prete => "pret", Reponse::Charge => "charge", Reponse::CleRefusee => "cle", Reponse::Absente => "arrete" };
    let contexte = if etat == "pret" { contexte_reel(&p) } else { None };
    json!({"etat": etat, "contexte": contexte.or(p["contexte"].as_u64()), "lance": lance})
}

#[tauri::command(async)]
pub fn moteur_demarrer(m: State<Moteur>, ia: String) -> Result<Value, String> {
    let p = ia::trouver(&ia)?;
    let Some(commande) = commande_de(&p) else { return Ok(json!({"deja": true})) };
    let mut garde = m.0.lock().unwrap();
    if garde.as_ref().is_some_and(|x| x.1 == ia) && ia::interroger(&p).0 != Reponse::Absente { return Ok(json!({"deja": true})); }
    let f = OpenOptions::new().create(true).truncate(false).write(true).open(verrou(&p)).map_err(|e| e.to_string())?;
    if unsafe { libc::flock(f.as_raw_fd(), libc::LOCK_SH | libc::LOCK_NB) } != 0 {
        return Err("L'IA est en train de s'arrêter. Réessaie dans quelques secondes.".into());
    }
    if ia::interroger(&p).0 != Reponse::Absente {
        *garde = Some((f, ia));
        return Ok(json!({"deja": true}));
    }
    let log = File::create(journal()).map_err(|e| e.to_string())?;
    let mut enfant = crate::commande("sh").args(["-c", commande]).current_dir(crate::maison())
        .stdin(Stdio::null()).stdout(log.try_clone().map_err(|e| e.to_string())?).stderr(log)
        .process_group(0).spawn().map_err(|e| format!("La commande ne démarre pas : {e}"))?;
    let pid = enfant.id().to_string();
    std::thread::spawn(move || enfant.wait());
    // Gardien : arrête le serveur et ses enfants quand plus personne ne tient le verrou, même si l'app plante.
    let mut g = crate::commande("bash")
        .args(["-c", r#"trap "" HUP; flock -x "$1" true; [ "$(ps -o pgid= -p "$2" | tr -d ' ')" = "$2" ] && kill -- "-$2""#, "_", &verrou(&p), &pid])
        .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
        .process_group(0).spawn().map_err(|e| e.to_string())?;
    std::thread::spawn(move || g.wait());
    *garde = Some((f, ia));
    Ok(json!({"deja": false}))
}

/// Rend le verrou. Le gardien arrête le serveur si aucun autre programme ne l'utilise.
#[tauri::command(async)]
pub fn moteur_arreter(m: State<Moteur>, ia: String) -> bool {
    let lance = m.0.lock().unwrap().take().map(|x| x.1);
    let Ok(p) = ia::trouver(&lance.unwrap_or(ia)) else { return true };
    if commande_de(&p).is_none() { return true; }
    for _ in 0..40 {
        // Le serveur ne répond plus avant d'avoir rendu la mémoire de la carte : on lui laisse un instant.
        if ia::interroger(&p).0 == Reponse::Absente { std::thread::sleep(Duration::from_millis(1500)); return true; }
        std::thread::sleep(Duration::from_millis(200));
    }
    false
}

/// Dernières lignes du journal du serveur, pour expliquer un démarrage raté.
#[tauri::command]
pub fn moteur_journal() -> String {
    let t = std::fs::read(journal()).map(|b| String::from_utf8_lossy(&b).into_owned()).unwrap_or_default();
    let l: Vec<&str> = t.lines().filter(|l| !l.trim().is_empty()).collect();
    l[l.len().saturating_sub(4)..].join("\n")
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
    let modele = procs.iter().filter(|p| p.2.starts_with("llama-server") || p.2.starts_with("ollama"))
        .map(|p| std::fs::read_to_string(format!("/proc/{}/status", p.0)).ok()
            .and_then(|t| t.lines().find(|l| l.starts_with("VmRSS")).and_then(|l| l.split_whitespace().nth(1)?.parse::<u64>().ok())).unwrap_or(0))
        .sum::<u64>();
    let mi = std::fs::read_to_string("/proc/meminfo").unwrap_or_default();
    let champ = |n: &str| mi.lines().find(|l| l.starts_with(n)).and_then(|l| l.split_whitespace().nth(1)?.parse::<u64>().ok()).unwrap_or(0);
    let gpu = Command::new("nvidia-smi").args(["--query-gpu=memory.used,memory.total", "--format=csv,noheader,nounits"]).output().ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().split(", ").filter_map(|x| x.parse::<u64>().ok()).collect::<Vec<_>>());
    json!({"app": app / 1024, "node": node / 1024, "modele": modele / 1024, "total": champ("MemTotal") / 1024, "libre": champ("MemAvailable") / 1024, "gpu": gpu})
}

//! Panneau de droite : modifications Git, fichiers du projet, serveurs lancés et terminaux.
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::os::fd::{AsRawFd, FromRawFd};
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

/// Chemin réel dans le projet. Un lien ou un « .. » qui en sort est refusé.
fn dedans(dossier: &str, chemin: &str) -> Result<PathBuf, String> {
    let base = fs::canonicalize(dossier).map_err(|_| "Dossier introuvable.")?;
    let p = fs::canonicalize(base.join(chemin)).map_err(|_| "Fichier introuvable.")?;
    if p.starts_with(&base) { Ok(p) } else { Err("Ce fichier est en dehors du projet.".into()) }
}

#[tauri::command(async)]
pub fn fichiers_lister(dossier: String, chemin: String) -> Result<Vec<Value>, String> {
    let mut l: Vec<(bool, String, u64)> = fs::read_dir(dedans(&dossier, &chemin)?).map_err(|e| e.to_string())?.flatten()
        .filter(|e| e.file_name() != ".git")
        .map(|e| { let m = fs::metadata(e.path()).ok(); (m.as_ref().is_some_and(|m| m.is_dir()), e.file_name().to_string_lossy().into_owned(), m.map_or(0, |m| m.len())) }).collect();
    l.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.to_lowercase().cmp(&b.1.to_lowercase())));
    Ok(l.into_iter().take(1000).map(|(d, n, t)| json!({"nom": n, "dossier": d, "taille": t})).collect())
}

#[tauri::command(async)]
pub fn fichier_lire(dossier: String, chemin: String) -> Result<Value, String> {
    let p = dedans(&dossier, &chemin)?;
    let taille = fs::metadata(&p).map_err(|e| e.to_string())?.len();
    let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
    let image = match ext.as_str() { "png" => "png", "jpg" | "jpeg" => "jpeg", "gif" => "gif", "webp" => "webp", "svg" => "svg+xml", "ico" => "x-icon", _ => "" };
    if !image.is_empty() {
        if taille > 15_000_000 { return Err("Image trop grosse pour l'aperçu.".into()); }
        let o = fs::read(&p).map_err(|e| e.to_string())?;
        return Ok(json!({"genre": "image", "url": format!("data:image/{image};base64,{}", crate::navigateur::base64(&o)), "taille": taille, "complet": p}));
    }
    let mut o = Vec::new();
    File::open(&p).map_err(|e| e.to_string())?.take(600_000).read_to_end(&mut o).map_err(|e| e.to_string())?;
    if o.iter().take(8000).any(|b| *b == 0) { return Ok(json!({"genre": "binaire", "taille": taille, "complet": p})); }
    Ok(json!({"genre": "texte", "texte": String::from_utf8_lossy(&o), "coupe": taille > 600_000, "taille": taille, "complet": p}))
}

fn git(dossier: &Path, a: &[&str]) -> Option<String> {
    let o = crate::commande("git").arg("-C").arg(dossier).args(["--no-optional-locks", "-c", "core.quotepath=off", "-c", "core.fsmonitor=false"]).args(a)
        .stdin(Stdio::null()).stderr(Stdio::null()).output().ok()?;
    o.status.success().then(|| String::from_utf8_lossy(&o.stdout).into_owned())
}
fn compter(d: &str) -> (usize, usize) {
    let corps = d.lines().skip_while(|l| !l.starts_with("@@"));
    corps.fold((0, 0), |(p, m), l| match l.as_bytes().first() { Some(b'+') => (p + 1, m), Some(b'-') => (p, m + 1), _ => (p, m) })
}
fn couper(d: &str, max: usize) -> String {
    match d.char_indices().nth(max) { Some((i, _)) => format!("{}\n… (suite coupée)", &d[..i]), None => d.to_string() }
}

/// Ce qui a changé depuis le dernier commit, fichier par fichier.
#[tauri::command(async)]
pub fn modifications(dossier: String) -> Value {
    let Some(racine) = git(Path::new(&dossier), &["rev-parse", "--show-toplevel"]).map(|r| PathBuf::from(r.trim())) else { return json!({"git": false, "fichiers": []}) };
    let depuis = if git(&racine, &["rev-parse", "--verify", "-q", "HEAD"]).is_some() { "HEAD" } else { "4b825dc642cb6eb9a060e54bf8d69288fbee4904" };
    let d = git(&racine, &["diff", depuis, "--no-color", "--no-ext-diff", "--no-textconv", "-M"]).unwrap_or_default();
    let mut f = decouper_diff(&d);
    for n in git(&racine, &["ls-files", "--others", "--exclude-standard", "-z"]).unwrap_or_default().split('\0').filter(|n| !n.is_empty()).take(200) {
        let o = File::open(racine.join(n)).ok().and_then(|x| { let mut o = vec![]; x.take(200_000).read_to_end(&mut o).ok()?; Some(o) }).unwrap_or_default();
        let t = if o.contains(&0) { None } else { String::from_utf8(o).ok() };
        let l = t.as_deref().map_or(0, |t| t.lines().count());
        f.push(json!({"chemin": n, "etat": "nouveau", "plus": l, "moins": 0, "diff": t.map_or("Fichier binaire".into(), |t| couper(&format!("@@ nouveau fichier @@\n{}", t.lines().map(|l| format!("+{l}")).collect::<Vec<_>>().join("\n")), 60_000))}));
    }
    f.sort_by(|a, b| a["chemin"].as_str().cmp(&b["chemin"].as_str()));
    json!({"git": true, "racine": racine, "fichiers": f})
}
fn decouper_diff(d: &str) -> Vec<Value> {
    let mut blocs: Vec<String> = vec![];
    for l in d.lines() { if l.starts_with("diff --git ") { blocs.push(String::new()); } if let Some(b) = blocs.last_mut() { b.push_str(l); b.push('\n'); } }
    blocs.iter().map(|b| {
        let apres = |p: &str| b.lines().take_while(|l| !l.starts_with("@@")).find_map(|l| l.strip_prefix(p).map(|x| x.trim_end_matches('\t').to_string()));
        let nom = apres("+++ b/").or_else(|| apres("rename to ")).or_else(|| apres("--- a/")).unwrap_or_else(|| b.lines().next().unwrap_or("").rsplit(" b/").next().unwrap_or("?").to_string());
        let etat = if apres("deleted file").is_some() { "supprimé" } else if apres("new file").is_some() { "nouveau" } else if apres("rename to ").is_some() { "renommé" } else { "modifié" };
        let (p, m) = compter(b); let corps: String = b.lines().skip_while(|l| !l.starts_with("@@")).collect::<Vec<_>>().join("\n");
        json!({"chemin": nom, "etat": etat, "plus": p, "moins": m, "diff": if corps.is_empty() { "Aucun texte à montrer".into() } else { couper(&corps, 60_000) }})
    }).collect()
}

/// Les serveurs lancés par la personne sur ce PC, pour les ouvrir d'un clic dans le navigateur.
#[tauri::command(async)]
pub fn serveurs() -> Vec<Value> {
    let web = ["node", "python", "uvicorn", "gunicorn", "php", "ruby", "deno", "bun", "java", "go", "vite", "next", "hugo", "caddy", "nginx", "flask", "MainThread", "npm"];
    let mut r: Vec<(u16, String)> = vec![];
    for (p, _, n) in ecoutes(|n| web.iter().any(|w| n.starts_with(w))) { if !r.iter().any(|x| x.0 == p) { r.push((p, n)); } }
    r.sort(); r.into_iter().map(|(p, n)| json!({"port": p, "nom": n})).collect()
}
/// Les ports ouverts par la personne, avec le programme qui les tient : (port, programme, nom).
pub fn ecoutes(garder: impl Fn(&str) -> bool) -> Vec<(u16, i32, String)> {
    let moi = unsafe { libc::getuid() }.to_string(); let mut ports: HashMap<String, u16> = HashMap::new();
    for f in ["/proc/net/tcp", "/proc/net/tcp6"] {
        for l in fs::read_to_string(f).unwrap_or_default().lines().skip(1) {
            let c: Vec<&str> = l.split_whitespace().collect();
            if c.len() > 9 && c[3] == "0A" && c[7] == moi { if let Some(p) = c[1].rsplit(':').next().and_then(|p| u16::from_str_radix(p, 16).ok()) { if p >= 1024 { ports.insert(format!("socket:[{}]", c[9]), p); } } }
        }
    }
    let mut r = vec![];
    for e in fs::read_dir("/proc").into_iter().flatten().flatten() {
        let Ok(pid) = e.file_name().to_string_lossy().parse::<i32>() else { continue };
        let nom = fs::read_to_string(e.path().join("comm")).unwrap_or_default().trim().to_string();
        if !garder(&nom) { continue; }
        for d in fs::read_dir(e.path().join("fd")).into_iter().flatten().flatten() {
            if let Some(p) = fs::read_link(d.path()).ok().and_then(|l| ports.get(l.to_string_lossy().as_ref()).copied()) { r.push((p, pid, nom.clone())); }
        }
    }
    r
}

// ---------- Terminaux ----------
struct Term { maitre: File, pid: i32 }
#[derive(Default)]
pub struct Terminaux(Mutex<HashMap<u32, Term>>);

fn mesure(f: &File, colonnes: u16, lignes: u16) {
    let t = libc::winsize { ws_row: lignes.clamp(2, 500), ws_col: colonnes.clamp(2, 1000), ws_xpixel: 0, ws_ypixel: 0 };
    unsafe { libc::ioctl(f.as_raw_fd(), libc::TIOCSWINSZ, &t); }
}

/// Garde les octets d'un caractère coupé en deux pour la lecture suivante.
fn texte_entier(reste: &mut Vec<u8>) -> String {
    let bon = match std::str::from_utf8(reste) { Ok(_) => reste.len(), Err(e) if e.error_len().is_none() => e.valid_up_to(), Err(_) => reste.len() };
    let t = String::from_utf8_lossy(&reste[..bon]).into_owned(); reste.drain(..bon); t
}

#[tauri::command(async)]
pub fn terminal_ouvrir(app: AppHandle, s: State<Terminaux>, id: u32, dossier: String, colonnes: u16, lignes: u16) -> Result<(), String> {
    let (mut m, mut e) = (0, 0);
    if unsafe { libc::openpty(&mut m, &mut e, std::ptr::null_mut(), std::ptr::null(), std::ptr::null()) } != 0 { return Err("Impossible d'ouvrir un terminal.".into()); }
    let (maitre, esclave) = unsafe { (File::from_raw_fd(m), File::from_raw_fd(e)) };
    // Sans ça, chaque programme lancé ensuite hériterait du terminal et l'empêcherait de se fermer.
    unsafe { libc::fcntl(m, libc::F_SETFD, libc::FD_CLOEXEC); libc::fcntl(e, libc::F_SETFD, libc::FD_CLOEXEC); }
    mesure(&maitre, colonnes, lignes);
    let ou = if Path::new(&dossier).is_dir() { PathBuf::from(dossier) } else { crate::maison() };
    let copie = || esclave.try_clone().map(Stdio::from).map_err(|e| e.to_string());
    let mut c = crate::commande(std::env::var("SHELL").ok().filter(|s| Path::new(s).is_file()).unwrap_or("/bin/bash".into()));
    c.current_dir(ou).env("TERM", "xterm-256color").env("COLORTERM", "truecolor").env("TERM_PROGRAM", "GrenCode").stdin(copie()?).stdout(copie()?).stderr(copie()?);
    unsafe { c.pre_exec(|| { if libc::setsid() < 0 || libc::ioctl(0, libc::TIOCSCTTY, 0) < 0 { return Err(std::io::Error::last_os_error()); } Ok(()) }); }
    let mut enfant = c.spawn().map_err(|e| format!("Le terminal ne démarre pas : {e}"))?;
    drop(c); drop(esclave);
    let mut lecture = maitre.try_clone().map_err(|e| e.to_string())?;
    s.0.lock().unwrap().insert(id, Term { maitre, pid: enfant.id() as i32 });
    std::thread::spawn(move || {
        let (mut b, mut reste) = (vec![0; 32768], vec![]);
        while let Ok(n) = lecture.read(&mut b) {
            if n == 0 { break; }
            reste.extend_from_slice(&b[..n]); let t = texte_entier(&mut reste);
            if !t.is_empty() { let _ = app.emit("terminal", json!({"id": id, "t": t})); }
            if n > 4096 { std::thread::sleep(std::time::Duration::from_millis(8)); }
        }
        let _ = enfant.wait(); app.state::<Terminaux>().0.lock().unwrap().remove(&id);
        let _ = app.emit("terminal", json!({"id": id, "fin": true}));
    });
    Ok(())
}
#[tauri::command(async)]
pub fn terminal_ecrire(s: State<Terminaux>, id: u32, texte: String) -> Result<(), String> {
    let f = s.0.lock().unwrap().get(&id).and_then(|t| t.maitre.try_clone().ok());
    f.ok_or("Ce terminal est fermé.")?.write_all(texte.as_bytes()).map_err(|e| e.to_string())
}
#[tauri::command]
pub fn terminal_taille(s: State<Terminaux>, id: u32, colonnes: u16, lignes: u16) { if let Some(t) = s.0.lock().unwrap().get(&id) { mesure(&t.maitre, colonnes, lignes); } }
#[tauri::command(async)]
pub fn terminal_fermer(s: State<Terminaux>, id: u32) { if let Some(t) = s.0.lock().unwrap().get(&id) { unsafe { libc::kill(-t.pid, libc::SIGHUP); } } }
pub fn tout_fermer(app: &AppHandle) { for t in app.state::<Terminaux>().0.lock().unwrap().values() { unsafe { libc::kill(-t.pid, libc::SIGHUP); } } }

#[cfg(test)]
#[path = "../../essais/volet.rs"]
mod essais;

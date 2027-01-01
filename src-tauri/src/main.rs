// GrenCode : une interface pour Qwen Code et le modèle local.
// Qwen Code (Node) n'est lancé que pendant une demande, puis fermé après un court repos.
mod discussions;
mod moteur;
mod navigateur;
mod qwen;
mod taches;
mod volet;
mod ia;
mod maj;
mod mcp;
mod mcp_local;

use serde_json::{json, Value};
use tauri::Manager;
use std::{fs, path::PathBuf, process::Command};

/// Commande sans nos réglages de rendu : ils casseraient les jeux ou navigateurs lancés ensuite.
pub fn commande(p: impl AsRef<std::ffi::OsStr>) -> Command {
    let mut c = Command::new(p);
    for v in ["WEBKIT_DISABLE_COMPOSITING_MODE", "WEBKIT_DISABLE_DMABUF_RENDERER", "__EGL_VENDOR_LIBRARY_FILENAMES"] { c.env_remove(v); }
    c
}

pub fn maison() -> PathBuf {
    PathBuf::from(std::env::var("HOME").expect("HOME absent"))
}
pub fn donnees() -> PathBuf {
    #[cfg(feature = "essai")]
    if let Ok(d) = std::env::var("GRENCODE_DONNEES") { let _ = fs::create_dir_all(&d); return d.into(); }
    let nouveau = maison().join(".local/share/grencode");
    let ancien = maison().join(".local/share/grenstudio");
    if !nouveau.exists() && ancien.exists() {
        let _ = fs::rename(&ancien, &nouveau);
    }
    let _ = fs::create_dir_all(&nouveau);
    nouveau
}

#[tauri::command]
fn etat_lire() -> Value {
    fs::read(donnees().join("etat.json"))
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_else(|| json!({}))
}

#[tauri::command]
fn etat_ecrire(etat: Value) -> Result<(), String> {
    let (tmp, fin) = (donnees().join("etat.json.tmp"), donnees().join("etat.json"));
    fs::write(&tmp, etat.to_string()).and_then(|_| fs::rename(tmp, fin)).map_err(|e| e.to_string())
}

/// Ouvre un lien web ou un dossier existant, rien d'autre.
#[tauri::command]
fn ouvrir(cible: String) -> Result<(), String> {
    let web = cible.starts_with("https://") || cible.starts_with("http://");
    if !web && !PathBuf::from(&cible).is_dir() {
        return Err("Lien refusé".into());
    }
    let mut e = commande("xdg-open").arg(cible).spawn().map_err(|e| e.to_string())?;
    std::thread::spawn(move || e.wait());
    Ok(())
}

/// Ce qui entoure une session : branche Git, instructions, connecteurs.
#[tauri::command]
fn environnement(dossier: String) -> Value {
    let d = PathBuf::from(&dossier);
    let racine = d.ancestors().find(|p| p.join(".git").exists());
    let branche = racine.and_then(|r| fs::read_to_string(r.join(".git/HEAD")).ok())
        .and_then(|h| h.trim().strip_prefix("ref: refs/heads/").map(String::from));
    let connecteurs: Vec<String> = fs::read(maison().join(".qwen/settings.json")).ok()
        .and_then(|b| serde_json::from_slice::<Value>(&b).ok())
        .and_then(|v| Some(v["mcpServers"].as_object()?.keys().cloned().collect())).unwrap_or_default();
    json!({"branche": branche, "instructions": instructions(&d).is_some(), "connecteurs": connecteurs})
}
/// Le QWEN.md du dossier, sinon celui de la racine du dépôt.
fn instructions(d: &std::path::Path) -> Option<PathBuf> {
    let fin = d.ancestors().position(|p| p.join(".git").exists()).unwrap_or(0);
    d.ancestors().take(fin + 1).map(|p| p.join("QWEN.md")).find(|p| p.is_file())
}
#[tauri::command]
fn ouvrir_instructions(dossier: String) -> Result<(), String> {
    let f = instructions(std::path::Path::new(&dossier)).ok_or("Aucun QWEN.md ici")?;
    let mut e = commande("xdg-open").arg(f).spawn().map_err(|e| e.to_string())?;
    std::thread::spawn(move || e.wait());
    Ok(())
}
/// L'interface est prête : la fenêtre s'affiche, sans éclair blanc.
#[tauri::command]
fn pret(fenetre: tauri::WebviewWindow) {
    // Pilotage pour les essais : exécute dans la page chaque « ordre.js » déposé dans ce dossier.
    #[cfg(feature = "essai")]
    if let Ok(d) = std::env::var("GRENCODE_PILOTE") {
        if std::env::var("GRENCODE_CACHE").is_err() { let _ = fenetre.show(); }
        std::thread::spawn(move || loop {
            std::thread::sleep(std::time::Duration::from_millis(200));
            let f = PathBuf::from(&d).join("ordre.js");
            if let Ok(js) = fs::read_to_string(&f) { let _ = fs::remove_file(&f); let _ = fenetre.eval(js); }
        });
        return;
    }
    #[cfg(feature = "essai")]
    if let Ok(f) = std::env::var("GRENCODE_ESSAI") {
        let _ = fenetre.eval(fs::read_to_string(f).unwrap_or_default());
        return;
    }
    let _ = fenetre.show();
}
#[cfg(feature = "essai")]
#[tauri::command]
fn essai_dire(texte: String) { println!("{texte}"); }

/// Dossier des discussions sans projet.
#[tauri::command]
fn dossier_discussions() -> String {
    let d = donnees().join("discussions");
    let _ = fs::create_dir_all(&d);
    d.to_string_lossy().into_owned()
}

/// Enregistre une image collée et renvoie son chemin.
#[tauri::command]
fn image_enregistrer(octets: Vec<u8>, ext: String) -> Result<String, String> {
    if octets.len() > 20_000_000 || !["png", "jpg", "webp", "gif"].contains(&ext.as_str()) {
        return Err("Image refusée : 20 Mo maximum, en PNG, JPG, WEBP ou GIF.".into());
    }
    let d = donnees().join("images");
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis();
    let p = d.join(format!("image-{t}.{ext}"));
    fs::write(&p, octets).map_err(|e| e.to_string())?;
    Ok(p.to_string_lossy().into_owned())
}

fn main() {
    // Rendu sans carte graphique : la mémoire vidéo reste pour le modèle.
    std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");
    std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    // Ne charge pas les pilotes graphiques : environ 80 Mo de RAM en moins.
    std::env::set_var("__EGL_VENDOR_LIBRARY_FILENAMES", "/dev/null");
    #[cfg(feature = "essai")]
    for x in std::env::var("ESSAI_ENV").unwrap_or_default().split(';').filter_map(|x| x.split_once('=')) { std::env::set_var(x.0, x.1); }
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(qwen::Sessions::default())
        .manage(moteur::Moteur::default())
        .manage(navigateur::Navigateur::default())
        .manage(volet::Terminaux::default())
        .setup(|app| {
            qwen::surveiller(app.handle().clone());
            if let Some(f) = app.get_webview_window("main") { navigateur::preparer(&f); }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            #[cfg(feature = "essai")] essai_dire,
            environnement, ouvrir_instructions, pret, etat_lire, etat_ecrire, ouvrir, dossier_discussions, image_enregistrer,
            discussions::lister, discussions::lire, discussions::consommation,
            discussions::mesure_ajouter, discussions::mesures,
            moteur::moteur_etat, moteur::moteur_demarrer, moteur::moteur_arreter, moteur::moteur_journal, moteur::memoire,
            qwen::envoyer, qwen::controler,
            navigateur::nav_aller, navigateur::nav_action, navigateur::nav_placer, navigateur::nav_photo, navigateur::nav_accord,
            taches::taches_lister, taches::tache_sortie, taches::tache_arreter, taches::taches_arreter,
            volet::modifications, volet::fichiers_lister, volet::fichier_lire, volet::serveurs,
            volet::terminal_ouvrir, volet::terminal_ecrire, volet::terminal_taille, volet::terminal_fermer,
            ia::cle_ecrire, ia::ia_detecter, ia::image_decrire,
            maj::maj_chercher, maj::maj_installer, maj::maj_redemarrer,
            mcp::mcp_lister, mcp::mcp_ajouter, mcp::mcp_retirer, mcp::mcp_activer, mcp_local::mcp_locaux, mcp_local::mcp_local_ajouter
        ])
        .build(tauri::generate_context!())
        .expect("démarrage impossible");
    app.run(|h, e| {
        if let tauri::RunEvent::Exit = e {
            volet::tout_fermer(h);
            qwen::tout_fermer(h);
        }
    });
}

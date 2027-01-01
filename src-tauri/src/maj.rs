//! Mises à jour depuis GitHub : on n'installe qu'un fichier signé par la clé du projet.
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
use std::path::Path;

fn nombres(v: &str) -> Option<[u32; 3]> {
    let m: Vec<u32> = v.strip_prefix('v').unwrap_or(v).split('.')
        .map(|x| if x.bytes().all(|c| c.is_ascii_digit()) { x.parse().ok() } else { None }).collect::<Option<_>>()?;
    m.try_into().ok()
}

/// Compare « 1.2.3 » nombre par nombre. Une version mal écrite n'est jamais plus récente.
pub fn plus_recente(nouvelle: &str, actuelle: &str) -> bool {
    matches!((nombres(nouvelle), nombres(actuelle)), (Some(n), Some(a)) if n > a)
}

#[derive(Debug)]
pub struct Annonce { pub version: String, pub notes: String, pub url: String, pub sha256: String, pub taille: u64, pub signature: Vec<u8> }

fn hexa(s: &str, octets: usize) -> Option<Vec<u8>> {
    if s.len() != octets * 2 || !s.bytes().all(|c| c.is_ascii_hexdigit()) { return None; }
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok()).collect()
}

fn adresse_permise(u: &str) -> bool {
    // Version d'essai seulement : accepte un serveur de ce PC pour tester une mise à jour complète.
    #[cfg(feature = "essai")]
    if u.starts_with("http://127.0.0.1:") { return true; }
    u.starts_with("https://github.com/Grenofar/grencode/releases/download/") && !u.contains("..")
}

/// Lit latest.json et refuse tout ce qui ne vient pas clairement du dépôt.
pub fn lire_annonce(texte: &str) -> Result<Annonce, String> {
    let v: Value = serde_json::from_str(texte).map_err(|_| "L'annonce de mise à jour est illisible.")?;
    let t = |c: &str| v[c].as_str().unwrap_or("").to_string();
    let a = Annonce { version: t("version"), notes: t("notes"), url: t("url"), sha256: t("sha256"), taille: v["taille"].as_u64().unwrap_or(0), signature: hexa(&t("signature"), 64).unwrap_or_default() };
    let bon = nombres(&a.version).is_some() && adresse_permise(&a.url)
        && hexa(&a.sha256, 32).is_some() && (1..=100_000_000).contains(&a.taille) && a.signature.len() == 64;
    if bon { Ok(a) } else { Err("L'annonce de mise à jour est incomplète ou suspecte : elle est refusée.".into()) }
}

pub fn empreinte(octets: &[u8]) -> String {
    Sha256::digest(octets).iter().map(|o| format!("{o:02x}")).collect()
}

/// Remplace le programme d'un seul coup : il n'est jamais absent ni à moitié écrit.
pub fn remplacer(app: &Path, octets: &[u8], precedente: &Path) -> Result<(), String> {
    let tmp = app.with_file_name(format!(".grencode-maj-{}", std::process::id()));
    let faire = || -> std::io::Result<()> {
        let mut f = std::fs::OpenOptions::new().write(true).create(true).truncate(true).mode(0o755).open(&tmp)?;
        f.write_all(octets)?;
        f.set_permissions(std::fs::Permissions::from_mode(0o755))?;
        f.sync_all()?;
        std::fs::copy(app, precedente)?;
        std::fs::rename(&tmp, app)
    };
    faire().map_err(|e| { let _ = std::fs::remove_file(&tmp); format!("Impossible de remplacer le programme : {e}") })
}

/// Clé publique qui reconnaît les vraies versions. La clé privée n'est jamais dans le dépôt.
pub const CLE_PUBLIQUE: &str = include_str!("../cle-publique.txt");
const ADRESSE: &str = "https://github.com/Grenofar/grencode/releases/latest/download/latest.json";

/// Texte signé : il lie la version au fichier, pour qu'une ancienne version ne puisse pas se faire passer pour une nouvelle.
pub fn message_signe(a: &Annonce) -> String {
    format!("grencode\n{}\n{}\n{}\n", a.version, a.sha256, a.taille)
}

pub fn signature_valide(a: &Annonce, cle_hex: &str) -> bool {
    let Some(cle) = hexa(cle_hex.trim(), 32) else { return false };
    ring::signature::UnparsedPublicKey::new(&ring::signature::ED25519, cle)
        .verify(message_signe(a).as_bytes(), &a.signature).is_ok()
}

fn telecharger(url: &str, max: u64, secondes: u64) -> Result<Option<Vec<u8>>, String> {
    let r = match ureq::get(url).timeout(std::time::Duration::from_secs(secondes)).call() {
        Ok(r) => r,
        Err(ureq::Error::Status(404, _)) => return Ok(None),
        Err(ureq::Error::Status(n, _)) => return Err(format!("GitHub a répondu {n}. Réessaie plus tard.")),
        Err(_) => return Err("GitHub est injoignable. Vérifie ta connexion.".into()),
    };
    let mut b = Vec::new();
    r.into_reader().take(max + 1).read_to_end(&mut b).map_err(|_| "Le téléchargement a été coupé.".to_string())?;
    if b.len() as u64 > max { return Err("Le fichier reçu est trop gros : mise à jour refusée.".into()); }
    Ok(Some(b))
}

/// La dernière version publiée, si sa signature est bonne.
fn derniere() -> Result<Option<Annonce>, String> {
    #[cfg(feature = "essai")]
    let adresse = std::env::var("GRENCODE_MAJ").unwrap_or_else(|_| ADRESSE.into());
    #[cfg(not(feature = "essai"))]
    let adresse = ADRESSE;
    let Some(b) = telecharger(&adresse, 100_000, 10)? else { return Ok(None) };
    let a = lire_annonce(&String::from_utf8_lossy(&b))?;
    if !signature_valide(&a, CLE_PUBLIQUE) { return Err("La signature de cette mise à jour est fausse : elle est refusée.".into()); }
    Ok(Some(a))
}

#[tauri::command(async)]
pub fn maj_chercher() -> Result<Value, String> {
    let actuelle = env!("CARGO_PKG_VERSION");
    Ok(match derniere()? {
        Some(a) if plus_recente(&a.version, actuelle) => json!({"actuelle": actuelle, "disponible": true, "version": a.version, "notes": a.notes}),
        _ => json!({"actuelle": actuelle, "disponible": false}),
    })
}

/// Le programme en cours. Après un remplacement, Linux ajoute « (deleted) » à son chemin.
fn programme() -> Result<std::path::PathBuf, String> {
    let p = std::env::current_exe().map_err(|e| e.to_string())?;
    Ok(p.to_str().and_then(|s| s.strip_suffix(" (deleted)")).map(Into::into).unwrap_or(p))
}

#[tauri::command(async)]
pub fn maj_installer() -> Result<(), String> {
    let a = derniere()?.filter(|a| plus_recente(&a.version, env!("CARGO_PKG_VERSION"))).ok_or("Tu as déjà la dernière version.")?;
    let b = telecharger(&a.url, a.taille, 180)?.ok_or("Le fichier de cette version est introuvable sur GitHub.")?;
    if b.len() as u64 != a.taille || empreinte(&b) != a.sha256.to_lowercase() {
        return Err("Le fichier reçu ne correspond pas à la version annoncée : rien n'a été modifié.".into());
    }
    remplacer(&programme()?, &b, &crate::donnees().join("version-precedente"))
        .map_err(|e| format!("{e}\nSi GrenCode est installé pour tout le PC, réinstalle-le avec la commande du README."))
}

#[tauri::command]
pub fn maj_redemarrer(app: tauri::AppHandle) -> Result<(), String> {
    // Le nouveau programme attend la fin de celui-ci, pour que le serveur de l'IA s'arrête proprement.
    crate::commande("sh").args(["-c", r#"while kill -0 "$1" 2>/dev/null; do sleep 0.2; done; exec "$2""#, "_", &std::process::id().to_string()])
        .arg(programme()?).stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null())
        .spawn().map_err(|e| e.to_string())?;
    app.exit(0);
    Ok(())
}

#[cfg(test)]
#[path = "../../essais/maj.rs"]
mod essais;
#[cfg(test)]
#[path = "../../essais/maj_signature.rs"]
mod essais_signature;

// Tests des tâches de fond : fiches, parenté des programmes, sorties et arrêt.
use super::*;
use std::os::unix::process::CommandExt;
use std::process::{Command, Stdio};
const S: &str = "3a5216e3-69af-44bd-b39a-506be5f38f2a";

fn lieu(nom: &str) -> (PathBuf, PathBuf) {
    let b = std::env::temp_dir().join(format!("grencode-taches-{nom}-{}", std::process::id())); let _ = fs::remove_dir_all(&b);
    let d = b.join("projet/background-shells").join(S); fs::create_dir_all(&d).unwrap(); (b, d)
}
fn fiche(d: &Path, id: &str, etat: &str, pid: u32) {
    fs::write(d.join(format!("shell-{id}.status")), json!({"id": id, "status": etat, "command": "sleep 60", "description": "dort", "startTime": "2027-01-01T09:00:00.000Z", "updatedAt": "2027-01-01T09:01:00.000Z", "pid": pid}).to_string()).unwrap();
}
fn dormeur() -> std::process::Child { Command::new("sh").args(["-c", "sleep 60 & sleep 60"]).stdin(Stdio::null()).process_group(0).spawn().unwrap() }

#[test]
fn une_tache_en_cours_est_bien_la_notre() {
    let (b, d) = lieu("etat"); let moi = std::process::id() as i32; let mut e = dormeur();
    fiche(&d, "bg_vraie", "running", e.id()); fiche(&d, "bg_autre", "running", 1); fiche(&d, "bg_finie", "completed", e.id()); fiche(&d, "bg_ratee", "failed", 0);
    let etats = |r| { let mut l: Vec<_> = fiches(&b, S, r).iter().map(|t| (t["id"].as_str().unwrap().to_string(), t["etat"].as_str().unwrap().to_string())).collect(); l.sort(); l.into_iter().map(|x| x.1).collect::<Vec<_>>() };
    assert_eq!(etats(Some(moi)), ["arrêtée", "terminée", "échec", "en cours"]);
    assert_eq!(etats(None), ["arrêtée", "terminée", "échec", "arrêtée"], "Qwen Code fermé : plus rien ne tourne");
    assert_eq!(fiches(&b, S, None).iter().find(|t| t["id"] == "bg_vraie").unwrap()["fin"], "2027-01-01T09:01:00.000Z");
    arreter(e.id() as i32).unwrap(); e.wait().unwrap(); assert_eq!(etats(Some(moi))[3], "arrêtée"); fs::remove_dir_all(b).unwrap();
}
#[test]
fn arreter_coupe_aussi_ce_que_la_commande_a_lance() {
    let mut e = dormeur(); let g = e.id() as i32; std::thread::sleep(Duration::from_millis(150));
    let t = std::thread::spawn(move || arreter(g)); e.wait().unwrap(); t.join().unwrap().unwrap();
    assert!(!vit(-g), "un enfant tourne encore");
}
#[test]
fn les_noms_bizarres_sont_refuses() {
    let (b, d) = lieu("noms"); fs::write(d.join("shell-bg_1.output"), "ok").unwrap(); fs::write(b.join("secret.output"), "non").unwrap();
    assert!(fichier(&b, S, "bg_1", "output").is_some());
    for id in ["", "../../../secret", "bg_1/../bg_1", "bg 1"] { assert!(fichier(&b, S, id, "output").is_none(), "{id}"); }
    for s in ["", "..", "../projet", "3a5216e3"] { assert!(fichier(&b, s, "bg_1", "output").is_none(), "{s}"); } fs::remove_dir_all(b).unwrap();
}
#[test]
fn la_sortie_est_lisible() {
    assert_eq!(nettoyer("\u{1b}[32mPrêt\u{1b}[0m\r\nLocal: http://localhost:3000\n"), "Prêt\nLocal: http://localhost:3000\n");
    assert_eq!(nettoyer("a\n10 %\r20 %\r100 %\n"), "a\n100 %\n"); assert_eq!(nettoyer("\u{1b}]0;titre\u{7}x"), "x"); assert_eq!(nettoyer("fin\r"), "fin");
    let (b, d) = lieu("longue"); let f = d.join("shell-x.output"); fs::write(&f, "é ligne\n".repeat(20_000) + "dernière").unwrap(); let t = fin_de(&f).unwrap();
    assert!(t.starts_with("… (début coupé)\né ligne\n") && t.ends_with("dernière") && t.len() < 61_000); fs::remove_dir_all(b).unwrap();
}

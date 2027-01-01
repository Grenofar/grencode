// Tests du panneau : fichiers, modifications, terminal.
use super::*;

fn dossier(nom: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("grencode-volet-{nom}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&d); fs::create_dir_all(d.join("sous")).unwrap(); d
}

#[test]
fn on_ne_sort_pas_du_projet() {
    let d = dossier("sortie"); let base = d.to_str().unwrap().to_string();
    fs::write(d.join("a.txt"), "é").unwrap(); std::os::unix::fs::symlink("/etc", d.join("lien")).unwrap();
    assert!(dedans(&base, "a.txt").is_ok() && dedans(&base, "sous/../a.txt").is_ok());
    for c in ["../", "../../etc/passwd", "/etc/passwd", "lien/passwd", "absent"] { assert!(dedans(&base, c).is_err(), "{c}"); }
    let l = fichiers_lister(base.clone(), "".into()).unwrap(); assert_eq!(l[0]["dossier"], true); assert_eq!(l.last().unwrap()["nom"], "a.txt");
    assert_eq!(fichier_lire(base, "a.txt".into()).unwrap()["texte"], "é"); fs::remove_dir_all(d).unwrap();
}

#[test]
fn les_modifications_git_sont_lues() {
    let d = dossier("git"); let b = d.to_str().unwrap().to_string();
    assert_eq!(modifications(b.clone())["git"], false);
    let g = |a: &[&str]| assert!(std::process::Command::new("git").arg("-C").arg(&d).args(["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false"]).args(a).output().unwrap().status.success(), "{a:?}");
    g(&["init", "-q"]); fs::write(d.join("avant.txt"), "1\n").unwrap();
    assert_eq!(modifications(b.clone())["fichiers"][0]["etat"], "nouveau", "dépôt sans aucun commit");
    fs::write(d.join("été .txt"), "un\n-- deux\ntrois\n").unwrap(); fs::write(d.join("mort.txt"), "x\n").unwrap(); fs::write(d.join("vieux.txt"), "a\nb\nc\nd\n").unwrap(); g(&["add", "."]); g(&["commit", "-qm", "a"]);
    fs::write(d.join("été .txt"), "un\n++ DEUX\ntrois\nquatre\n").unwrap(); fs::remove_file(d.join("mort.txt")).unwrap(); g(&["mv", "vieux.txt", "sous/neuf.txt"]); fs::write(d.join("ajout.txt"), "a\nb\n").unwrap();
    let m = modifications(b); let f = m["fichiers"].as_array().unwrap();
    let v: Vec<_> = f.iter().map(|f| (f["chemin"].as_str().unwrap(), f["etat"].as_str().unwrap(), f["plus"].as_u64().unwrap(), f["moins"].as_u64().unwrap())).collect();
    assert_eq!(v, vec![("ajout.txt", "nouveau", 2, 0), ("mort.txt", "supprimé", 0, 1), ("sous/neuf.txt", "renommé", 0, 0), ("été .txt", "modifié", 2, 1)]);
    fs::remove_dir_all(d).unwrap();
}

#[test]
fn un_caractere_coupe_en_deux_attend_la_suite() {
    let mut r = "aé".as_bytes()[..2].to_vec(); assert_eq!(texte_entier(&mut r), "a"); r.push("é".as_bytes()[1]); assert_eq!(texte_entier(&mut r), "é");
    let mut r = vec![b'a', 0xff, b'b']; assert_eq!(texte_entier(&mut r), "a\u{fffd}b");
}

// Tests des connecteurs trouvés sur le PC.
use super::*;
fn maison(nom: &str) -> PathBuf {
    let m = std::env::temp_dir().join(format!("grencode-mcp-{nom}-{}", std::process::id())); let _ = fs::remove_dir_all(&m);
    let ecrire = |f: &str, v: Value| { let p = m.join(f); fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, v.to_string()).unwrap(); };
    ecrire(".config/Claude/claude_desktop_config.json", json!({"mcpServers": {"grenos": {"command": "/usr/bin/env"}, "Mon outil !": {"command": "absent-partout", "args": ["--api-key", "SECRET1", "--token=SECRET2", "aZ3dE5fG7hJ9kL1mN3pQ5rS7"], "env": {"CLE": "SECRET3"}}, "coupe": {"command": "x", "disabled": true}}}));
    ecrire(".claude.json", json!({"mcpServers": {"doublon": {"command": "/usr/bin/env"}, "web": {"type": "http", "url": "https://a.fr/mcp?cle=SECRET4", "headers": {"Authorization": "Bearer SECRET5"}}, "flux": {"type": "sse", "url": "https://b.fr/sse"}, "faux": {"url": "file:///etc/passwd"}}}));
    ecrire("Documents/GitHub/jeu/.mcp.json", json!({"mcpServers": {"jeu": {"command": "./outil.sh"}}})); fs::write(m.join("Documents/GitHub/jeu/outil.sh"), "").unwrap();
    fs::create_dir_all(m.join("Documents/abime")).unwrap(); fs::write(m.join("Documents/abime/.mcp.json"), "{pas du json").unwrap(); m
}
#[test]
fn les_connecteurs_du_pc_sont_proposes_une_fois_sans_leurs_cles() {
    let m = maison("liste"); let l = proposer(&m, &json!({})); let t = json!(l).to_string();
    let noms: Vec<_> = l.iter().map(|x| x["nom"].as_str().unwrap()).collect(); assert_eq!(noms, ["Mon-outil", "grenos", "flux", "web", "jeu"]);
    assert!(!t.contains("SECRET") && !t.contains("aZ3dE5"), "{t}"); assert_eq!(l[0]["cles"], json!(["CLE"])); assert_eq!(l[0]["introuvable"], true); assert_eq!(l[1]["introuvable"], false);
    assert_eq!(l[4]["source"], "Dossier jeu"); assert_eq!(l[4]["introuvable"], false, "le chemin part du dossier du projet"); fs::remove_dir_all(m).unwrap();
}
#[test]
fn ajouter_garde_les_cles_et_les_autres_reglages() {
    let m = maison("ajout"); let (d, r) = (proposer(&m, &json!({})), json!({"theme": "x", "mcpServers": {"web": {"command": "autre"}}})); let de = |n: &str| d.iter().find(|x| x["nom"] == n).unwrap().clone();
    let go = |r: Value, n: &str| { let x = de(n); prendre(&m, r, n, x["source"].as_str().unwrap(), x["detail"].as_str().unwrap()).unwrap() };
    let (r, nom) = go(r, "web"); assert_eq!(nom, "web-2"); assert_eq!(r["theme"], "x"); assert_eq!(r["mcpServers"]["web"]["command"], "autre"); assert_eq!(r["mcpServers"]["web-2"], json!({"httpUrl": "https://a.fr/mcp?cle=SECRET4", "headers": {"Authorization": "Bearer SECRET5"}}));
    let (r, _) = go(r, "Mon-outil"); assert_eq!(r["mcpServers"]["Mon-outil"]["env"]["CLE"], "SECRET3"); let (r, _) = go(r, "jeu"); assert_eq!(r["mcpServers"]["jeu"]["cwd"], json!(m.join("Documents/GitHub/jeu"))); let (r, _) = go(r, "flux"); assert_eq!(r["mcpServers"]["flux"]["url"], "https://b.fr/sse");
    assert_eq!(proposer(&m, &r).len(), 1, "déjà ajoutés : plus proposés"); assert!(prendre(&m, json!({}), "grenos", "Claude Desktop", "rm -rf /").is_err(), "pas ce qui était affiché"); fs::remove_dir_all(m).unwrap();
}

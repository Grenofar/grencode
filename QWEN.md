# GrenCode : consignes du projet

App de bureau Linux (Rust + Tauri 2) qui donne une interface à Qwen Code et aux IA locales.

## Où est quoi
| Fichier | Rôle |
|---|---|
| `src-tauri/src/main.rs` | démarrage, réglages (`etat_lire`, `etat_ecrire`), liste des commandes dans `generate_handler!` |
| `src-tauri/src/moteur.rs` | démarre et arrête le modèle local, mesure la mémoire |
| `src-tauri/src/qwen.rs` | lance Qwen Code et dialogue avec lui, une ligne JSON par message |
| `src-tauri/src/discussions.rs` | lit les discussions enregistrées, compte les tokens |
| `ui/index.html`, `ui/style.css`, `ui/app.js` | l'interface, en JavaScript simple, sans framework |
| `ui/md.js` | affiche le Markdown |
| `src-tauri/src/navigateur.rs`, `navigateur.js` | navigateur intégré et ses outils pour l'IA |
| `src-tauri/src/volet.rs`, `ui/volet.js`, `ui/navigateur.js` | panneau à onglets : modifications, fichiers, terminal |
| `src-tauri/src/taches.rs`, `ui/taches.js` | tâches en arrière-plan : liste, sortie, arrêt |
| `src-tauri/src/mcp_local.rs` | connecteurs déjà présents sur le PC, proposés dans la page des connecteurs |
| `ui/suite.js` | message proposé par l'IA, accepté avec Tab |
| `ui/annexe.js` | conversation annexe, en lecture seule |
| `src-tauri/src/ia.rs`, `mcp.rs`, `maj.rs` et `ui/page-*.js` | profils d'IA, connecteurs, mises à jour et leurs pages |
| `essais/` | tests écrits par Claude. **Tu ne peux pas les modifier** : c'est ton code qui doit les faire passer |

## Travailler
1. Lis seulement les fichiers cités dans la demande. `ui/app.js` est long : utilise la recherche, puis lis la zone utile.
2. Fais uniquement ce qui est demandé. Ne renomme et ne réécris rien d'autre.
3. Lance `bash verifier.sh`. Il doit finir par `TOUT EST BON`. Sinon, lis l'erreur et corrige.
4. Réponds en 3 lignes : ce qui est fait, le résultat de `verifier.sh`, ce qui n'est pas vérifié.

## Règles
- N'invente aucune fonction. Pour une bibliothèque Rust, lis son code dans `~/.cargo/registry/src/`.
- N'ajoute aucune dépendance sans qu'on te le demande.
- Code et commentaires en français, sans accents dans les noms de fonctions et de variables.
- Une commande Tauri : `#[tauri::command]`, puis son nom dans `generate_handler!` de `main.rs`. Côté interface : `await appel('nom', { argument })`.
- Dans l'interface, crée les éléments avec `h('balise.classe', { attributs }, enfants)`. Jamais `innerHTML` avec un texte qui vient d'ailleurs.
- **Apostrophe dans un texte JavaScript** : écris `\u2019`, par exemple `'L\u2019app'`. Une apostrophe droite ferme la chaîne et casse toute l'app. En Rust, dans une chaîne entre guillemets doubles, `'` ne pose pas de problème.
- Ne touche pas à Git : c'est Claude qui relit et enregistre. Ne lance pas l'app.

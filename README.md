# GrenStudio

Une interface de bureau pour **Qwen Code** et un modèle **local**. Rust et Tauri 2, sans framework web.

## Ce qu'elle fait
- Range les sessions **par dossier** et relit celles faites dans le terminal.
- Suit le **contexte**, les **tokens par seconde** et le **temps** de chaque demande.
- Regroupe les étapes de Qwen, montre les modifications, demande l'autorisation avant d'agir.
- Prend un message **pendant le travail** : il est transmis dès la fin de l'action en cours.
- Démarre le modèle au premier message et l'arrête à la fermeture.

## Pourquoi c'est léger
- Qwen Code (Node) n'est lancé que **pendant une demande**, puis fermé après 45 secondes de repos.
- Les pilotes graphiques ne sont pas chargés : la mémoire de la carte reste pour le modèle.

## Ce qu'il faut
Linux, WebKitGTK 4.1, Qwen Code dans `~/.local/node/bin/qwen` et un script `~/.local/bin/ia-serveur` qui lance llama.cpp sur le port 8089.

```bash
cd src-tauri && cargo build --release
```

## État
Première version, testée sur **un seul PC**. Le mode `stream-json` de Qwen Code peut changer d'une version à l'autre.

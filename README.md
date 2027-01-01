# GrenCode

Une interface de bureau **légère** pour coder avec une **IA locale**. Rust et Tauri, moins de 10 Mo sur le disque.

**Inspiré de Claude Code**, pour les IA qui tournent chez toi. Projet indépendant, sans lien avec Anthropic ni avec Alibaba. Le moteur est [Qwen Code](https://github.com/QwenLM/qwen-code) ; GrenCode lui donne une interface et le branche sur l'IA de ton choix.

![GrenCode, avec des données d'exemple](docs/capture.png)

## Ce que ça fait
- Range les sessions **par dossier** et relit celles faites dans le terminal.
- Suit le **contexte**, les **tokens par seconde** et le **temps** de chaque demande.
- Montre chaque modification et **demande ton accord** avant d'agir, selon le mode choisi.
- Prend tes messages **pendant le travail** : ils sont transmis dès la fin de l'action en cours.
- A un **navigateur intégré que l'IA pilote** : elle ouvre ton site, clique, lit les erreurs et vérifie ses corrections.
- Affiche les **modifications**, les **fichiers** et un vrai **terminal** dans des onglets.
- **Propose ton prochain message** en gris dans la barre : `Tab` pour l'accepter.
- Marche **avec ou sans dossier** : pour coder, ou juste pour discuter.
- Ouvre une **conversation annexe** : une question à part, sans rien ajouter à la session en cours.
- Suit les **tâches en arrière-plan** : sites lancés, commandes longues, agents. Tu lis leur sortie et tu les arrêtes.
- Fait regarder tes **images** par une IA qui les voit, si la tienne ne sait pas.
- Branche des **connecteurs MCP** : recherche, base de données, outils maison.
- Se met à jour **toute seule**, avec des versions signées.

## Installer
Il faut Linux 64 bits, [Node.js 22](https://nodejs.org) et WebKitGTK 4.1.

```bash
npm install -g @qwen-code/qwen-code
```
```bash
curl -fsSL https://github.com/Grenofar/grencode/releases/latest/download/installer.sh | bash
```
Le script installe tout dans ton dossier personnel, sans mot de passe administrateur. Tu peux [le lire](installer.sh) avant.

## Brancher ton IA
Ouvre **Paramètres → IA**. « Chercher sur ce PC » trouve les serveurs déjà lancés. Sinon, « Ajouter une IA » :

| IA | Adresse | Avant |
|---|---|---|
| **Ollama** | `http://127.0.0.1:11434/v1` | `ollama pull <modèle>` |
| **LM Studio** | `http://127.0.0.1:1234/v1` | démarre le serveur local dans l'app |
| **llama.cpp** | `http://127.0.0.1:8080/v1` | `llama-server -m modele.gguf -c 65536 --jinja` |
| **vLLM** | `http://127.0.0.1:8000/v1` | `vllm serve <modèle>` |
| **Service en ligne** | celle du service, souvent en `/v1` | une clé API |

- **Modèle** : le nom exact donné par le serveur.
- **Contexte** : celui réglé sur ton serveur. Trop grand, l'IA plante ; trop petit, elle oublie. **32 000 tokens** est un minimum confortable.
- **Commande de démarrage**, facultative : GrenCode lance ton serveur au premier message et l'arrête à la fermeture.
- Le modèle doit savoir **appeler des outils**. Sans ça, il discute mais ne modifie rien.

Ta clé reste sur ton PC, dans un fichier lisible par toi seul. Avec un service en ligne, ton code lui est envoyé.

## Le navigateur et l'IA
Demande par exemple : « lance le site, ouvre-le et teste tous les boutons ». L'IA voit la page sous forme de texte : boutons numérotés, champs, erreurs JavaScript, images cassées, éléments cachés par un autre.

- Elle **clique et écrit seulement sur les sites de ton PC** (`localhost`). Ailleurs, elle demande ton accord pour ouvrir (sauf en mode YOLO), puis peut lire, pas agir.
- Rien n'est gardé : ni cookies, ni historique.
- L'appareil photo joint une image de la page à ton message.

## Conversation annexe
« + » puis **Conversation annexe**, ou `Ctrl + ;`. L'IA reçoit un résumé de la session et peut lire les fichiers du projet. Elle ne modifie rien et ne lance rien, même en mode YOLO. Le résumé remplace une copie complète, qu'une IA locale mettrait longtemps à relire. Ses réponses ne rejoignent la session que si tu cliques sur « Envoyer à la session principale ».

Une IA locale fait une chose à la fois : si elle travaille déjà, ta réponse arrive à la fin de son action en cours.

## Tâches en arrière-plan
Un bouton en haut de la fenêtre compte ce qui tourne. Un site lancé par l'IA **reste ouvert** tant que tu ne l'arrêtes pas ; il s'arrête avec GrenCode, ou si tu changes d'IA.

## Images
Coche « Sait lire les images » pour une de tes IA. Quand tu glisses une image et que ton IA ne la voit pas, GrenCode te propose un **compte rendu** : il charge l'autre IA, elle décrit l'image, puis la tienne reprend la discussion. Sur mon PC, l'aller-retour prend environ **1 min 30**.

## Connecteurs MCP
**Paramètres → Connecteurs**, puis une adresse web ou une commande. Ceux **déjà déclarés sur ton PC** (Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, LM Studio, Gemini CLI, `.mcp.json` d'un projet) sont proposés et s'ajoutent d'un clic, clés comprises. Ils sont partagés avec Qwen Code dans le terminal. Une commande MCP s'exécute sur ton PC : n'ajoute que des connecteurs de confiance.

## Ce que ça pèse
Mesuré sur un seul PC, sous Debian 13 :

| | RAM |
|---|---|
| GrenCode | environ 170 Mo, un peu plus avec une page ouverte |
| Qwen Code | 125 à 290 Mo pendant le travail, puis fermé après 45 secondes de repos, sauf si une tâche tourne encore |

GrenCode ne charge pas les pilotes graphiques : **la mémoire de la carte reste pour le modèle**.

## Comment c'est fait
Une partie du code de cette version a été écrite par **Qwen3.6 35B, en local sur une RTX 5060 8 Go**, dans GrenCode même. Claude a écrit la base et les tests, relu et corrigé. L'historique Git dit qui a fait quoi.

```bash
bash verifier.sh                            # tests
cd src-tauri && cargo build --release       # programme
```
Publier une version : change le numéro dans `src-tauri/Cargo.toml` et `tauri.conf.json`, ajoute une partie dans `CHANGELOG.md`, puis pousse l'étiquette `v1.2.3`. GitHub compile, signe et publie.

## État
Jeune projet, testé sur **un seul PC**. Linux x86_64 seulement. Le mode de Qwen Code utilisé ici peut changer d'une version à l'autre : si une mise à jour casse quelque chose, ouvre un ticket.

## In English
GrenCode is a lightweight Linux desktop app for coding with a **local AI**, inspired by Claude Code and powered by Qwen Code. It works with any OpenAI-compatible server (Ollama, LM Studio, llama.cpp, vLLM). The AI can drive a built-in browser to test your local site. The interface is in French for now.

Licence [MIT](LICENSE). Le terminal utilise [xterm.js](https://xtermjs.org), sous licence MIT.

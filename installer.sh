#!/usr/bin/env bash
# Installe GrenCode dans ton dossier personnel, sans mot de passe administrateur.
set -euo pipefail
BASE="${GRENCODE_BASE:-https://github.com/Grenofar/grencode/releases/latest/download}"
erreur() { echo "Erreur : $*" >&2; exit 1; }

[ "$(uname -s)-$(uname -m)" = Linux-x86_64 ] || erreur "GrenCode existe seulement pour Linux 64 bits (x86_64)."
for c in curl sha256sum; do command -v "$c" >/dev/null || erreur "il manque le programme $c."; done
BIBLIOS=$(PATH="$PATH:/sbin:/usr/sbin" ldconfig -p 2>/dev/null || true)
[[ "$BIBLIOS" == *libwebkit2gtk-4.1.so.0* ]] ||
  erreur "il manque WebKitGTK 4.1. Sous Debian ou Ubuntu : sudo apt install libwebkit2gtk-4.1-0"

T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
echo "Téléchargement…"
for f in latest.json grencode-linux-x86_64 grencode.png; do
  curl -fsSL --proto '=https,http' --retry 2 -o "$T/$f" "$BASE/$f" || erreur "téléchargement impossible : $f"
done
ATTENDUE=$(sed -n 's/.*"sha256": *"\([0-9a-f]\{64\}\)".*/\1/p' "$T/latest.json")
[ -n "$ATTENDUE" ] && [ "$(sha256sum "$T/grencode-linux-x86_64" | cut -d' ' -f1)" = "$ATTENDUE" ] || erreur "le fichier reçu est abîmé. Rien n'a été installé."

B="$HOME/.local/bin"; A="$HOME/.local/share/applications"; I="$HOME/.local/share/icons/hicolor/256x256/apps"
mkdir -p "$B" "$A" "$I"
install -m755 "$T/grencode-linux-x86_64" "$B/.grencode-nouveau"; mv -f "$B/.grencode-nouveau" "$B/grencode"
install -m644 "$T/grencode.png" "$I/grencode.png"
cat > "$A/grencode.desktop" <<FIN
[Desktop Entry]
Type=Application
Name=GrenCode
Comment=Coder avec une IA locale
Exec="$B/grencode"
Icon=grencode
Terminal=false
Categories=Development;
Keywords=code;ia;ai;qwen;ollama;
StartupWMClass=grencode
FIN
command -v update-desktop-database >/dev/null && update-desktop-database "$A" 2>/dev/null || true

if ! command -v qwen >/dev/null && [ ! -x "$HOME/.local/node/bin/qwen" ]; then
  echo "Il manque Qwen Code, le moteur de GrenCode. Installe Node.js 22, puis : npm install -g @qwen-code/qwen-code"
fi
echo "GrenCode est installé. Ouvre-le depuis ton menu d'applications, ou avec : $B/grencode"

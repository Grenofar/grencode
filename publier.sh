#!/usr/bin/env bash
# Prépare les fichiers d'une version : programme, installateur, icône et annonce signée.
# La clé privée arrive par CLE_MAJ (GitHub) ou par ~/.config/grencode/maj-cle-privee.pem (chez grnfr).
set -euo pipefail
cd "$(dirname "$0")"
V=$(sed -n 's/^version = "\(.*\)"/\1/p' src-tauri/Cargo.toml | head -1)
APP=src-tauri/target/release/grencode
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; umask 077
if [ -n "${CLE_MAJ:-}" ]; then printf '%s\n' "$CLE_MAJ" > "$T/cle.pem"; else cp ~/.config/grencode/maj-cle-privee.pem "$T/cle.pem"; fi
# La clé doit correspondre à celle que l'app connaît, sinon personne ne pourrait se mettre à jour.
P=$(openssl pkey -in "$T/cle.pem" -pubout -outform DER | tail -c 32 | od -An -tx1 | tr -d ' \n')
[ "$P" = "$(tr -d '[:space:]' < src-tauri/cle-publique.txt)" ] || { echo "La clé privée ne correspond pas à src-tauri/cle-publique.txt" >&2; exit 1; }
umask 022; rm -rf sortie; mkdir sortie
install -m755 "$APP" sortie/grencode-linux-x86_64
cp installer.sh sortie/; cp src-tauri/icons/128x128@2x.png sortie/grencode.png
S=$(sha256sum "$APP" | cut -d' ' -f1); N=$(stat -c %s "$APP")
printf 'grencode\n%s\n%s\n%s\n' "$V" "$S" "$N" > "$T/message"
openssl pkeyutl -sign -inkey "$T/cle.pem" -rawin -in "$T/message" -out "$T/signature"
awk -v v="## $V" '$0==v{f=1;next} /^## /{f=0} f' CHANGELOG.md | sed '/./,$!d' > sortie-notes.md
[ -s sortie-notes.md ] || { echo "CHANGELOG.md n'a pas de partie « ## $V »" >&2; exit 1; }
BASE="${GRENCODE_DEPOT:-https://github.com/Grenofar/grencode/releases/download}" V="$V" S="$S" N="$N" SIG=$(od -An -tx1 -v "$T/signature" | tr -d ' \n') python3 - <<'P'
import json, os
e = os.environ
json.dump({'version': e['V'], 'notes': open('sortie-notes.md', encoding='utf-8').read().strip(),
           'url': f"{e['BASE']}/v{e['V']}/grencode-linux-x86_64",
           'sha256': e['S'], 'taille': int(e['N']), 'signature': e['SIG']}, open('sortie/latest.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
P
echo "Version $V prête : $(ls sortie | tr '\n' ' ')"

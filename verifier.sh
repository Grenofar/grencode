#!/usr/bin/env bash
# Vérifie tout le projet. À lancer après chaque modification.
cd "$(dirname "$0")" || exit 1
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-4}"
echo "== JavaScript"; for f in ui/*.js; do node --input-type=module --check < "$f" || { echo "ÉCHEC dans $f"; exit 1; }; done; echo "syntaxe OK"
echo "== Tests JavaScript"; node --test --test-reporter=dot essais/*.test.mjs || { node --test essais/*.test.mjs 2>&1 | grep -E 'not ok|Error|expected|actual' | head -20; exit 1; }
echo; echo "== Rust"; cd src-tauri && cargo test --quiet 2>&1 | grep -vE '^\s*$|^running 0' | tail -${LIGNES:-45}; test "${PIPESTATUS[0]}" = 0 || { echo "ÉCHEC Rust"; exit 1; }
echo "TOUT EST BON"

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

BLOOD="${BLOOD:-$HOME/.blood/bin/blood}"
mkdir -p .build public/games/skidmarks public/games/galaga public/games/zeewolf

echo "Building Blood WASM games..."
(cd games/skidmarks && "$BLOOD" build skidmarks --target wasm32-unknown-unknown --emit cdylib --release -o ../../public/games/skidmarks/skidmarks.wasm)
(cd games/galaga && "$BLOOD" build galaga --target wasm32-unknown-unknown --emit cdylib --release -o ../../public/games/galaga/galaga.wasm)
(cd games/zeewolf && "$BLOOD" build zeewolf --target wasm32-unknown-unknown --emit cdylib --release -o ../../public/games/zeewolf/zeewolf.wasm)

echo "Building blood-web island (sebday-app.wasm)..."
"$BLOOD" build sebday_app.bw_call -o .build/sebday-app.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full

echo "Building blood-web SSG..."
"$BLOOD" build ssg.main --release -o .build/sebday-ssg

echo "Generating static site -> dist/..."
rm -rf dist
./.build/sebday-ssg .

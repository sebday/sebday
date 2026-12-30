#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

BLOOD="${BLOOD:-$HOME/.blood/bin/blood}"
GAMES=(
  skidmarks galaga zeewolf worms turrican2 syndicate speedball2 settlers
  swos jamespond jamespond2 commando chaosengine cannonfodder a10
)

mkdir -p .build
for g in "${GAMES[@]}"; do
  mkdir -p "public/games/$g"
done

echo "Building Blood WASM games..."
for g in "${GAMES[@]}"; do
  (cd "games/$g" && "$BLOOD" build "$g" --target wasm32-unknown-unknown --emit cdylib --release -o "../../public/games/$g/$g.wasm")
done

echo "Building blood-web island (sebday-app.wasm)..."
"$BLOOD" build sebday_app.bw_call -o .build/sebday-app.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full

echo "Building blood-web SSG..."
"$BLOOD" build ssg.main --release -o .build/sebday-ssg

echo "Generating static site -> dist/..."
rm -rf dist
./.build/sebday-ssg .

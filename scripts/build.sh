#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

BLOOD="${BLOOD:-$HOME/.blood/bin/blood}"
unset BLOOD_CC
mkdir -p .build vendor/amiblood

# Blood path deps must live inside this checkout, so refresh copies from the
# sibling amiblood tree when it is present. Do not write back into amiblood.
AMIBLOOD="${AMIBLOOD:-$HOME/Projects/amiblood}"
if [ -d "$AMIBLOOD/core" ] && [ -d "$AMIBLOOD/os" ]; then
    rsync -a --delete "$AMIBLOOD/core/" vendor/amiblood/core/
    rsync -a --delete "$AMIBLOOD/os/" vendor/amiblood/os/
fi

echo "Building blood-web islands (3D shed, Bloodbench amiga)..."
"$BLOOD" build sebday_shed.bw_call -o .build/sebday-shed.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
"$BLOOD" build sebday_amiga.bw_call -o .build/sebday-amiga.wasm --emit cdylib --target wasm32-unknown-unknown --opt 3 --lto full

echo "Building blood-web SSG..."
"$BLOOD" build ssg.main -o .build/sebday-ssg --release

echo "Generating static site -> dist/..."
rm -rf dist
./.build/sebday-ssg .
python3 scripts/cachebust_runtime.py

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

BLOOD="${BLOOD:-$HOME/.blood/bin/blood}"
unset BLOOD_CC
mkdir -p .build

echo "Building blood-web islands (Launcher, 3D shed)..."
"$BLOOD" build sebday_launcher.bw_call -o .build/sebday-launcher.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
"$BLOOD" build sebday_shed.bw_call -o .build/sebday-shed.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full

echo "Building blood-web SSG..."
"$BLOOD" build ssg.main -o .build/sebday-ssg --release

echo "Generating static site -> dist/..."
rm -rf dist
./.build/sebday-ssg .
python3 scripts/cachebust_runtime.py

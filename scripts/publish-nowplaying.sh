#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
# shellcheck disable=SC1091
source .env
set +a
export PATH="$HOME/.local/share/mise/shims:/usr/bin:$PATH"
exec node scripts/publish-nowplaying.mjs "$@"

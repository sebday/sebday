#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

./scripts/build.sh
CI=1 wrangler pages deploy dist --project-name=sebday-blog --branch=master

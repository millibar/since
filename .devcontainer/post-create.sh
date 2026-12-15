#!/usr/bin/env bash
set -euo pipefail

# Claude Code
curl -fsSL https://claude.ai/install.sh | bash

cd "$(dirname "$0")/.."
if [ -f package.json ]; then
  npm ci || npm install
  # Chromium for Playwright E2E tests, plus the OS libraries it needs (uses sudo)
  npx playwright install --with-deps chromium
fi

#!/bin/bash
# Start Claude Mobile server manually
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVER_DIR="$(dirname "$SCRIPT_DIR")"

cd "$SERVER_DIR"

# Ensure built
if [ ! -d "dist" ]; then
  echo "Building TypeScript..."
  npm run build
fi

echo "Starting Claude Mobile server..."
exec node dist/index.js

#!/usr/bin/env bash
# Build the VitePress website from src/.
# Usage: _publishing/build-web.sh [output-dir]
set -euo pipefail
cd "$(dirname "$0")"

OUT="${1:-dist/web}"
mkdir -p dist site/.vitepress

# VitePress project = minimal scaffold + a *copy* of the book sources,
# so the website and the print builds share the exact same Markdown.
# (Copy, not symlink: Vite resolves node_modules from the realpath of
# each imported file, and a symlink would point back outside the site.)
rm -rf site/src site/.vitepress/cache
rm -f site/index.md
cp -r ../src site/src
cp site/src/index.md site/index.md
cp assets/vitepress.config.mts site/.vitepress/config.mts
cp assets/site-package.json site/package.json

(cd site && npm install --no-audit --no-fund --loglevel=error)
(cd site && npx vitepress build . --outDir "../$OUT")

echo "Built $OUT"
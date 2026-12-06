#!/usr/bin/env bash
# Build the VitePress website from src/.
# Website-only pages live in src/web/; book content in 01-frontmatter/,
# 02-chapters/, 03-backmatter/.
# Usage: _publishing/build-web.sh [output-dir]
set -euo pipefail
cd "$(dirname "$0")"

OUT="${1:-dist/web}"
mkdir -p dist site/.vitepress

# VitePress project = minimal scaffold + a *copy* of the sources, so the
# website and the print builds share the exact same Markdown.
# (Copy, not symlink: Vite resolves node_modules from the realpath of
# each imported file, and a symlink would point back outside the site.)
rm -rf site/src site/.vitepress/cache
rm -f site/index.md
cp -r ../src site/src
# src/web/ holds website-only pages; its index.md becomes the site root and
# the rest of src/web/ is served from the root too (not under /web/).
cp site/src/web/index.md site/src/index.md
# src/web/ holds website-only pages; its index.md becomes the site home.
# The rest of src/web/ files are re-rooted next to the built pages.
for f in site/src/web/*.md; do
  [ "$f" = "site/src/web/index.md" ] && continue
  cp "$f" "site/src/$(basename "$f")"
done
rm -rf site/src/web
cp assets/vitepress.config.mts site/.vitepress/config.mts
cp assets/site-package.json site/package.json

(cd site && npm install --no-audit --no-fund --loglevel=error)
(cd site && npx vitepress build . --outDir "../$OUT")

echo "Built $OUT"
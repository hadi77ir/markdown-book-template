#!/usr/bin/env bash
# Build the VitePress website from src/.
# Website-only pages live in src/web/; book content in 01-frontmatter/,
# 02-chapters/, 03-backmatter/.
# Usage: _publishing/build-web.sh [output-dir]
set -euo pipefail
cd "$(dirname "$0")"

OUT="${1:-dist/web}"
mkdir -p dist site/.vitepress

# Subdirectory support: VitePress' `base` must match where the site is
# served from, or every absolute link and asset breaks. The base comes from
# site-config.json ("base") — separate from "slug" (the release artifact
# name), so a site can live at a custom domain root ("base": "/") while
# releases keep the repo slug. Env BASE overrides for one-off builds.
BASE="${BASE:-$(python3 -c "import json;print(json.load(open('site-config.json')).get('base', '/'))")}"

# VitePress project = minimal scaffold + a *copy* of the sources, so the
# website and the print builds share the exact same Markdown.
# (Copy, not symlink: Vite resolves node_modules from the realpath of
# each imported file, and a symlink would point back outside the site.)
rm -rf site/src site/.vitepress/cache site/.vitepress/theme
rm -f site/index.md
mkdir -p site/.vitepress
cp assets/mermaid-toggle.ts site/.vitepress/mermaid-toggle.ts
mkdir -p site/.vitepress/theme
cp assets/theme.ts site/.vitepress/theme/index.ts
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
cp site-config.json site/site-config.json
# Inject the base path into the copied config.
BASE="$BASE" python3 - site/.vitepress/config.mts <<'PY'
import os, sys
p = sys.argv[1]
s = open(p).read()
s = s.replace("base: '/'", "base: %r" % os.environ['BASE'])
open(p, 'w').write(s)
PY
# Fill the site home page from site-config.json (no hardcoded book values
# in src/web/index.md: {{...}} placeholders are replaced here).
SITE_JSON=site/site-config.json python3 - <<'PY'
import json, os, re
site = json.load(open('site/site-config.json'))
p = 'site/src/index.md'
s = open(p).read()
repl = {
  '{{title}}': site['title'],
  '{{subtitle}}': site['subtitle'],
  '{{tagline}}': site['tagline'],
  '{{repo}}': site['repo'],
}
for k, v in repl.items():
  s = s.replace(k, v)
open(p, 'w').write(s)
PY
cp assets/site-package.json site/package.json

(cd site && npm install --no-audit --no-fund --loglevel=error)
(cd site && npx vitepress build . --outDir "../$OUT")

echo "Built $OUT"
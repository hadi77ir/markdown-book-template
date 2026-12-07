#!/usr/bin/env bash
# Build the ePub from src/ — pure Node, no Pandoc.
# Reuses build-book.mjs (callouts + mermaid expansion) and assembles the
# EPUB 3 package by hand (it is just a zip of xhtml + metadata).
# Usage: _publishing/build-epub.sh [output.epub]
set -euo pipefail
cd "$(dirname "$0")"

OUT="${1:-dist/book.epub}"
mkdir -p dist

# Book-wide metadata comes from site-config.json (single source of truth).
eval "$(python3 - <<'PY'
import json, shlex
s = json.load(open('site-config.json'))
for k in ('title', 'author', 'year', 'license', 'lang'):
    print(f'{k.upper()}={shlex.quote(s[k])}')
PY
)"

# 1. Concatenate sources in reading order
{
  for f in \
    $(find ../src/01-frontmatter -maxdepth 1 -name '*.md' | sort) \
    $(find ../src/02-chapters -mindepth 2 -name '*.md' | sort) \
    $(find ../src/03-backmatter -maxdepth 1 -name '[!a]*.md' | sort) \
    $(find ../src/03-backmatter -maxdepth 1 -name 'a[0-9][0-9]-*.md' | sort); do
    cat "$f"
    echo
    echo
  done
} > dist/_body.md

# 2. Expand callouts + mermaid -> HTML (shared with the PDF build)
node build-book.mjs dist/_body.md dist/_body.html

# 3. Split the HTML into one xhtml file per top-level <h1>/<h2> section,
#    using the same marked pipeline for consistency.
node epub-split.mjs dist/_body.html dist/_epub-parts

# 4. Package as EPUB 3
node epub-package.mjs \
  --title "$TITLE" \
  --author "$AUTHOR" \
  --date "$YEAR" \
  --lang "$LANG" \
  --rights "$LICENSE" \
  --cover ../src/assets/cover.png \
  --css assets/epub.css \
  --parts dist/_epub-parts \
  --out "$OUT"

rm -rf dist/_epub-parts dist/_epub-diagrams dist/parts.json dist/*.stage dist/_body.md dist/_body.html
echo "Built $OUT"
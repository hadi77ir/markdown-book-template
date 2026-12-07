#!/usr/bin/env bash
# Build the PDF from src/ with ironpress (HTML -> PDF, no LaTeX needed).
# Markdown is first expanded to HTML by build-book.mjs (callouts, mermaid).
# Usage: _publishing/build.sh pdf [output.pdf]
set -euo pipefail
cd "$(dirname "$0")"

OUT="${2:-dist/book.pdf}"
mkdir -p dist

# Book-wide metadata comes from site-config.json (single source of truth).
eval "$(python3 - <<'PY'
import json, shlex
s = json.load(open('site-config.json'))
for k in ('title', 'subtitle', 'author', 'year', 'license'):
    print(f'{k.upper()}={shlex.quote(s[k])}')
PY
)"

# Source order: 01-frontmatter/*.md, then 02-chapters/<NN-name>/*.md (dirs
# sorted, files sorted within each chapter dir), then 03-backmatter/*.md
# (plain articles, then appendices a01-*, a02-*, ...).
list_sources() {
  find ../src/01-frontmatter -maxdepth 1 -name '*.md' | sort
  find ../src/02-chapters -mindepth 2 -name '*.md' | sort
  find ../src/03-backmatter -maxdepth 1 -name '[!a]*.md' | sort
  find ../src/03-backmatter -maxdepth 1 -name 'a[0-9][0-9]-*.md' | sort
}

# 0. Assemble raw Markdown (blank lines between files keep headings apart)
{
  for f in $(list_sources); do
    cat "$f"
    echo
    echo
  done
} > dist/_body.md

# 0b. Expand callouts + mermaid -> HTML (vector SVG via data URIs)
node build-book.mjs dist/_body.md dist/_body.html

# 0c. The canonical combined Markdown of the book (release artifact).
#     Gzipped and named after the book slug: dist/<slug>.md.gz
SLUG="${BOOK_SLUG:-book}"
gzip -9 -c dist/_body.md > "dist/${SLUG}.md.gz"

# 1. Table of contents: chapter files (NN-*.md) as top-level entries,
#    other files as second level. ironpress cannot produce page numbers
#    (no two-pass renderer), so entries are internal links only.
{
  for f in $(list_sources); do
    base=$(basename "$f" .md)
    text=$(grep -m1 '^# ' "$f" | sed 's/^# //' || true)
    [ -n "$text" ] || text=$(grep -m1 '^## ' "$f" | sed 's/^## //' || true)
    [ -n "$text" ] || text="$base"
    anchor=$(echo "$text" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')
    case "$f" in
      */02-chapters/*/0[0-9]-*)
        printf '* [%s](#%s)\n' "$text" "$anchor" ;;
      */02-chapters/*)
        printf '    * [%s](#%s)\n' "$text" "$anchor" ;;
      */03-backmatter/a[0-9][0-9]-*)
        printf '* [%s](#%s)\n' "$text" "$anchor" ;;
      *)
        printf '* [%s](#%s)\n' "$text" "$anchor" ;;
    esac
  done
} > dist/_toc.md

# 2. Assemble the final HTML document:
#    cover + title page + TOC + body
#    (title-page placeholders are filled from site-config.json)
python3 - <<'PY' > dist/_head.html
import json
s = json.load(open('site-config.json'))
head = open('assets/book-head.html').read()
for k, v in [('{{title}}', s['title']), ('{{subtitle}}', s['subtitle']),
             ('{{author}}', s['author']), ('{{license}}', s['license']),
             ('{{year}}', s['year'])]:
    head = head.replace(k, v)
print(head)
PY

{
  cat dist/_head.html
  echo
  echo '<h1>Table of Contents</h1>'
  node -e '
    const { marked } = await import("marked")
    const toc = (await import("node:fs")).readFileSync("dist/_toc.md", "utf8")
    process.stdout.write(await marked.parse(toc))
  ' --input-type=module
  echo
  echo '<div class="page-break"></div>'
  cat dist/_body.html
} > dist/_book.html

# 3. Convert. ironpress resolves relative <img src>/@font-face urls against
#    --base-path with no ".." support, so stage the cover and fonts next to
#    the build inputs.
cp ../src/assets/cover.png dist/cover.png
cp assets/cmunrm.ttf assets/cmunbx.ttf assets/cmunti.ttf assets/cmunbi.ttf \
   assets/cmunss.ttf assets/cmunsx.ttf \
   assets/FiraCode-Regular.ttf assets/FiraCode-Bold.ttf dist/

ironpress --page-size a4 --margin 56 \
  --base-path dist \
  --footer '{page} / {pages}' \
  dist/_book.html "$OUT"

cp dist/_book.html /tmp/bookcopy.html
rm -f dist/_book.html dist/_head.html dist/_body.md dist/_body.html dist/_toc.md dist/cover.png \
      dist/cmunrm.ttf dist/cmunbx.ttf dist/cmunti.ttf dist/cmunbi.ttf \
      dist/cmunss.ttf dist/cmunsx.ttf dist/FiraCode-Regular.ttf dist/FiraCode-Bold.ttf
echo "Built $OUT and dist/${SLUG}.md.gz"
#!/usr/bin/env bash
# Build the PDF from src/ with ironpress (Markdown -> PDF, no LaTeX needed).
# Usage: _publishing/build.sh pdf [output.pdf]
set -euo pipefail
cd "$(dirname "$0")"

OUT="${2:-dist/book.pdf}"
mkdir -p dist

# ironpress resolves <img src> relative to --base-path with no ".." support,
# so stage the cover next to the build inputs.
cp ../src/assets/cover.png dist/cover.png
cp assets/cmunrm.ttf assets/cmunbx.ttf assets/cmunti.ttf assets/cmunbi.ttf assets/cmunss.ttf assets/cmunsx.ttf assets/FiraCode-Regular.ttf assets/FiraCode-Bold.ttf dist/

# Source order: frontmatter/*.md, then chapters/<NN-name>/*.md (dirs sorted,
# files sorted within each chapter dir), then backmatter/*.md.
list_sources() {
  find ../src/frontmatter -maxdepth 1 -name '*.md' | sort
  find ../src/chapters -mindepth 2 -name '*.md' | sort
  find ../src/backmatter -maxdepth 1 -name '*.md' | sort
}

# 1. Collect sources with blank lines between files, so headings never glue
#    to the previous file's last paragraph.
{
  for f in $(list_sources); do
    cat "$f"
    echo
    echo
  done
} > dist/_body.md

# 2. Table of contents: chapter files (NN-*.md) as top-level entries,
#    other files as second level. ironpress cannot produce page numbers
#    (no two-pass renderer), so entries are internal links only.
{
  for d in $(find ../src/frontmatter ../src/chapters ../src/backmatter -mindepth 1 -maxdepth 2 -type d 2>/dev/null | sort); do
    :
  done
  for f in $(list_sources); do
    base=$(basename "$f" .md)
    text=$(grep -m1 '^# ' "$f" | sed 's/^# //' || true)
    [ -n "$text" ] || text=$(grep -m1 '^## ' "$f" | sed 's/^## //' || true)
    [ -n "$text" ] || text="$base"
    case "$f" in
      */chapters/*/0[0-9]-*)
        # first file of a chapter: top-level entry
        printf '* [%s](#%s)\n' "$text" "$(echo "$text" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')" ;;
      */chapters/*)
        # subsequent article in a chapter: nested entry
        printf '    * [%s](#%s)\n' "$text" "$(echo "$text" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')" ;;
      *)
        printf '* [%s](#%s)\n' "$text" "$(echo "$text" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')" ;;
    esac
  done
} > dist/_toc.md

# 3. Assemble: cover + title page + TOC + body
{
  cat assets/book-head.html
  echo
  echo '# Table of Contents'
  echo
  cat dist/_toc.md
  echo
  echo '<div class="page-break"></div>'
  echo
  cat dist/_body.md
} > dist/_book.md

# 4. Convert (fonts and images load via relative paths from --base-path)
ironpress --page-size a4 --margin 56 \
  --base-path dist \
  --footer '{page} / {pages}' \
  dist/_book.md "$OUT"

cp dist/_book.md dist/_book.keep.md 2>/dev/null; rm -f dist/_book.md dist/_body.md dist/_toc.md dist/cover.png
echo "Built $OUT"